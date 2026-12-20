"""Use a separate local checkout of the Spatial4D evaluator in offline mode."""
import argparse
import itertools
import json
from pathlib import Path
import re
import sys
import tempfile

from paired import letters
from route_solver import pairs, require


TASK = "route_plan"


def key(row):
    qid = row["id"]
    require(type(qid) in (str, int) and str(qid).strip(), "Expected a nonempty ID")
    return str(qid)


def index(rows):
    require(isinstance(rows, list), "Expected an array of rows")
    by_id = {}
    for row in rows:
        qid = key(row)
        require(qid not in by_id, f"Duplicate ID {qid}")
        by_id[qid] = row
    return by_id


def blind(qa):
    """Whitelist inputs before inference. No answer lookup is needed here."""
    from spatial4d.data import resolve_context, task_name

    public = []
    for qid, row in index(qa).items():
        require(task_name(row.get("question_type") or TASK) == TASK, "Expected Route Plan")
        require(isinstance(row.get("question"), str), f"Expected plain question text for {qid}")
        raw = row.get("options")
        if isinstance(raw, dict):
            raw = list(raw.values())
        require(raw is None or isinstance(raw, str) or
                (isinstance(raw, list) and all(isinstance(s, str) for s in raw)),
                f"Expected option descriptions as plain text for {qid}")
        question, choices, _ = resolve_context(row, TASK, {})
        require(question.strip() and choices and all(choices.values()), f"Check options for {qid}")
        visible = dict(id=qid, question=question, options=choices)
        for field in ("video_path", "image_path"):
            value = row.get(field)
            if value is not None:
                require(isinstance(value, str) or
                        (field == "image_path" and isinstance(value, list)
                         and all(isinstance(s, str) for s in value)), f"Invalid {field} for {qid}")
                visible[field] = value
        public.append(visible)
    require(public, "Empty QA file")
    return public


def option_warnings(items):
    """Flag the explicit 'choose either ...' pattern used by the public examples."""
    warnings = []
    for row in items:
        match = re.search(r"(?i:choose either)\s+((?:[A-Z],\s*)+[A-Z],?\s+or\s+[A-Z])\b",
                          row["question"])
        if match:
            stated = re.findall(r"\b[A-Z]\b", match[1])
            if set(stated) != set(row["options"]):
                warnings.append(dict(id=row["id"], stated=stated, options=sorted(row["options"])))
    return warnings


def join(qa, predictions):
    """Join only after prediction. Always use the annotation file as the denominator."""
    from spatial4d.rules import ground_truth_labels

    annotated, pred = index(qa), index(predictions)
    require(not pred.keys() - annotated.keys(), "Unexpected prediction IDs")
    rows, flags = [], {}
    for item in blind(qa):
        qid = item["id"]
        target = annotated[qid]["ground_truth"]
        gold = ground_truth_labels(target, True)
        steps = re.findall(r"(\d+)\.\s*\[please fill in\]", item["question"], re.I)
        require(gold and all(v in item["options"] for v in gold), f"Invalid reference for {qid}")
        if steps:
            require(len(steps) == len(set(steps)) == len(gold), f"Check blank count for {qid}")
        record = dict(id=qid, question_type=TASK, options=item["options"],
                      question=item["question"], ground_truth=target, model_answer=None)
        guess = pred.get(qid)
        if guess is not None:
            require(("answer" in guess) != ("model_answer" in guess),
                    f"Supply a letter array or raw model output for {qid}")
            if "answer" in guess:
                seq = guess["answer"]
                raw = ", ".join(letters(seq)) if seq not in (None, []) else None
            else:
                raw = guess["model_answer"]
                require(raw is None or isinstance(raw, str), f"Expected text for {qid}")
            record["model_answer"] = raw
            status = guess.get("inference_status", "ok")
            require(isinstance(status, str) and status.strip().lower() in {"ok", "failed", "error"},
                    f"Use the evaluator's ok or failed status for {qid}")
            record["inference_status"] = status.strip().lower()
            error = guess.get("inference_error")
            require(error is None or isinstance(error, str), f"Expected an error string for {qid}")
            record["inference_error"] = error
            fallback = guess.get("fallback", False)
            require(type(fallback) is bool, "Invalid fallback flag")
            flags[qid] = fallback
        rows.append(record)
    return rows, flags


def score(qa, predictions):
    from spatial4d.evaluation import calculate_directory

    rows, flags = join(qa, predictions)
    with tempfile.TemporaryDirectory() as work:
        path = Path(work) / "result_route_plan.json"
        path.write_text(json.dumps(rows), encoding="utf-8")
        report = calculate_directory(work, judge=None)
    require(report["scoring_mode"] == "rule_based" and report["new_model_calls"] == 0
            and report["samples"] == len(qa) and set(report["task_scores"]) == {TASK},
            "Unexpected scorer mode or coverage")
    report["missing_prediction_ids"] = [r["id"] for r in rows if r["id"] not in flags]
    report["option_warnings"] = option_warnings(rows)
    report["parsed_predictions"] = [
        dict(id=r["id"], answer=r["prediction_normalized"] if r["parse_status"] == "ok" else None,
             fallback=flags.get(r["id"], False)) for r in report["cases"]]
    return report


def check():
    """Exhaust all two-slot comparisons, exercise failure modes and score the station."""
    from evidence import assess
    from route_solver import load

    fixture = load(Path(__file__).with_name("observations.json"))
    question = ("1. Approach the clock. 2. [please fill in]. 3. Walk towards the bench. "
                "4. [please fill in]. 5. Walk to the gate. 6. Continue to the platform.")
    options = dict(A="turn right", B="go upstairs", C="turn left", D="go downstairs",
                   E="turn 180 degrees")
    qa, predictions, expected = [], [], []
    sequences = list(itertools.product(options, repeat=2))
    for k, (truth, guess) in enumerate(itertools.product(sequences, repeat=2)):
        qa.append(dict(id=k, question=question, options=options, ground_truth=list(truth)))
        predictions.append(dict(id=k, answer=list(guess)))
        expected.append(int(guess == truth))
    for name, raw in [("short", "C"), ("long", "C, C, C"), ("empty", ""),
                      ("missing", None), ("failed", "C, C")]:
        qa.append(dict(id=name, question=question, options=options, ground_truth=["C", "C"]))
        if name != "missing":
            predictions.append(dict(id=name, model_answer=raw,
                                    inference_status="failed" if name == "failed" else "ok"))
        expected.append(0)
    qa.append(dict(id=fixture["id"], question=question, options=options, ground_truth=["C", "A"]))
    predictions.append(assess(fixture)["prediction"])
    expected.append(1)
    report = score(qa, predictions[::-1])
    require([c["score"] for c in report["cases"]] == expected, "Exact comparisons differ")
    require(report["missing_prediction_ids"] == ["missing"], "Missing ID was not recorded")
    require(report["parsed_predictions"][-1] == predictions[-1], "Station mapping differs")
    probe = dict(qa[-1], question="For each blank, choose either A, B, C or D. " + question)
    visible = blind([probe])
    require(len(option_warnings(visible)) == 1 and set(visible[0]) == {"id", "question", "options"},
            "Question export or option audit failed")
    return dict(synthetic_checks=len(expected), pair_comparisons=len(sequences)**2,
                failure_controls=5, station=report["parsed_predictions"][-1]["answer"],
                rules=report["rules_version"], new_model_calls=report["new_model_calls"])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("evaluator", type=Path, help="Trusted local Spatial4D evaluation checkout")
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("check", help="Run synthetic scoring checks")
    for command in ("blind", "score"):
        p = sub.add_parser(command)
        p.add_argument("qa", type=Path)
        if command == "score":
            p.add_argument("predictions", type=Path)
        p.add_argument("output", type=Path, help="New local JSON file")
    args = parser.parse_args()
    try:
        root = args.evaluator.resolve()
        require((root / "spatial4d" / "evaluation.py").is_file(), "Missing Spatial4D evaluator")
        sys.path.insert(0, str(root))
        from spatial4d.data import read_qa_rows
        if args.command == "check":
            print(json.dumps(check(), indent=2))
            return
        qa = read_qa_rows(args.qa)
        if args.command == "score":
            pred = json.loads(args.predictions.read_text(encoding="utf-8-sig"), object_pairs_hook=pairs)
            output = score(qa, pred)
        else:
            output = blind(qa)
            warnings = option_warnings(output)
            if warnings:
                print("Review option discrepancies:", json.dumps(warnings), file=sys.stderr)
        with args.output.open("x", encoding="utf-8") as handle:
            json.dump(output, handle, ensure_ascii=False, indent=2)
    except (ImportError, OSError, KeyError, ValueError, TypeError) as err:
        parser.error(str(err))


if __name__ == "__main__":
    main()
