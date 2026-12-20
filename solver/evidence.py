"""Audit turn evidence on an explicit set of candidate links and poses.

This consumes preprocessed observations of a static scene, not video. A
positive claim requires a witnessed walk per pose and agreement even when
all unknown links are admitted. This is conditional on candidate coverage.
"""
import argparse
import json
from pathlib import Path

from compact import diagnose
from paired import letters
from route_solver import ACTIONS, compile_graph, load, number, require, solve


def frames(values):
    require(isinstance(values, list) and all(type(i) is int and i >= 0 for i in values),
            "Frame IDs must be a list of nonnegative integers")
    return set(values)


def validate(case):
    require(isinstance(case, dict) and set(case) == {
        "id", "source", "nodes", "poses", "goal", "links", "instructions", "options"
    }, "Expected a preprocessed question without answers")
    require(isinstance(case["id"], str) and case["id"].strip(), "Missing question ID")
    poses = case["poses"]
    require(isinstance(poses, list) and poses and
            all(isinstance(p, dict) and set(p) == {"start", "heading"} for p in poses),
            "Supply one or more paired start positions and headings")
    mapping = case["options"]
    require(isinstance(mapping, dict) and mapping, "Supply the item's option letters")
    letters(list(mapping))
    actions = list(mapping.values())
    require(all(a in ACTIONS for a in actions) and len(set(actions)) == len(actions),
            "Expected distinct actions")
    slots = [s["slot"] for s in case["instructions"] if "slot" in s]
    require(slots and all(isinstance(s, list) and set(s) == set(actions) for s in slots),
            "Every slot must include exactly the supplied options")
    compile_graph(case)  # validate endpoints and geometry even for blocked links
    ids, seen = set(), set()
    for edge in case["links"]:
        require(set(edge) <= {"from", "to", "entry", "exit", "open", "blocked", "confidence"},
                "Unexpected observation field")
        key = edge["from"], edge["to"]
        require(key not in seen, "Merge observations of the same directed link first")
        seen.add(key)
        require(number(edge["confidence"]) > 0, "A candidate needs a positive weight")
        ids |= frames(edge["open"]) | frames(edge["blocked"])
    return ids


def witness(graph, sequence):
    """Trace one confirmed walk without enumerating other answer sequences."""
    actions = iter(sequence)
    fixed = [{"slot": [next(actions)]} if "slot" in step else step
             for step in graph["instructions"]]
    result = solve(dict(graph, instructions=fixed))
    path = iter(result["ranked"][0]["path"])
    node = next(path)
    by_pair = {(e["from"], e["to"]): e["open"] for e in graph["links"]}
    trace = []
    for k, step in enumerate(fixed, 1):
        if "move" in step or "stairs" in step or step.get("slot", [None])[0] in ("up", "down"):
            other = next(path)
            trace.append({"step": k, "from": node, "to": other, "frames": by_pair[node, other]})
            node = other
    return trace


def prediction(case, sequence, direct):
    """Map actions to item letters and apply one common fallback policy."""
    codes = {act: code for code, act in case["options"].items()}
    output = [codes[a] for a in sequence] if sequence else None
    fallback = direct is not None and sequence is None
    if direct is not None:
        require(isinstance(direct, dict) and set(direct) == {"id", "answer"}
                and direct["id"] == case["id"], "Expected the matching direct prediction")
        answer = direct["answer"]
        if answer is not None:
            require(len(letters(answer)) == sum("slot" in s for s in case["instructions"])
                    and all(c in case["options"] for c in answer), "Invalid direct prediction")
        if fallback:
            output = answer
    return dict(id=case["id"], answer=output, fallback=fallback)


def ranked_control(case, rows, direct):
    """Accept only a unique best sequence common to all starting poses."""
    agreed = rows[0]["sequence"]
    if any(row["sequence"] != agreed for row in rows):
        agreed = None
    return dict(poses=rows, sequence=agreed, prediction=prediction(case, agreed, direct))


def assess(case, hide=(), direct=None, compare=False):
    """Compare confirmed and possible graphs, with optional frame masking."""
    ids = validate(case)
    mask = frames(list(hide))
    require(mask <= ids, "A hidden frame is absent from the observations")
    confirmed, possible, uncertain, exclusions = [], [], [], []
    for edge in case["links"]:
        opened = sorted(frames(edge["open"]) - mask)
        blocked = sorted(frames(edge["blocked"]) - mask)
        clean = dict(edge, open=opened, blocked=blocked)
        if opened and not blocked:
            confirmed.append(clean)
        elif blocked and not opened:
            exclusions.append({"from": edge["from"], "to": edge["to"], "frames": blocked})
            continue
        else:
            uncertain.append({"from": edge["from"], "to": edge["to"],
                              "reason": "conflict" if opened else "unseen",
                              "open": opened, "blocked": blocked})
        possible.append(clean)

    poses, unique = [], set()
    full_rows, local_rows = [], []
    for pose in case["poses"]:
        lower = dict(case, **pose, links=confirmed)
        upper = dict(case, **pose, links=possible)
        lo, hi = diagnose(lower), diagnose(upper)
        if compare:
            local = solve(upper, greedy=True)
            full_rows.append(dict(pose, status=hi["status"], sequence=hi["top_sequence"]))
            chosen = local["ranked"][0]["sequence"] if local["status"] == "resolved" else None
            local_rows.append(dict(pose, status=local["status"], sequence=chosen,
                                   local_tie=local.get("local_tie")))
        row = dict(pose, confirmed=lo["support"], possible=hi["support"],
                   preferred=hi["top_sequence"])
        if hi["support"] == "unique":
            unique.add(tuple(hi["top_sequence"]))
        if lo["support"] == "unique":
            row["confirmed_sequence"] = lo["top_sequence"]
            row["witness"] = witness(lower, lo["top_sequence"])
        poses.append(row)

    if all(p["possible"] == "none" for p in poses):
        status = "unsupported"
    elif len(unique) > 1 or any(p["possible"] == "multiple" for p in poses):
        status = "ambiguous"
    elif any(p["confirmed"] == "none" for p in poses):
        status = "insufficient"
    else:
        status = "supported"

    sequence = list(next(iter(unique))) if status == "supported" else None
    report = dict(status=status, source=case["source"], hidden=sorted(mask), sequence=sequence,
                  prediction=prediction(case, sequence, direct),
                  poses=poses, uncertain=uncertain, exclusions=exclusions)
    if compare:
        report["ranked_full"] = ranked_control(case, full_rows, direct)
        report["ranked_local"] = ranked_control(case, local_rows, direct)
    return report


def audit(case):
    """Remove all observations of one frame at a time. Keep geometry fixed."""
    rows = []
    for frame in sorted(validate(case)):
        result = assess(case, [frame])
        rows.append(dict(frame=frame, status=result["status"], sequence=result["sequence"]))
    return rows


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("file", nargs="?", type=Path, default=Path(__file__).with_name("observations.json"))
    parser.add_argument("--direct", type=Path, help="Precomputed direct answer for the same item")
    parser.add_argument("--compare", action="store_true", help="Compare ranked full and local search")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--hide", nargs="+", type=int, default=[], help="Omit these frame IDs")
    mode.add_argument("--audit", action="store_true", help="Also test each single frame omission")
    args = parser.parse_args()
    try:
        data = load(args.file)
        report = assess(data, args.hide, load(args.direct) if args.direct else None, args.compare)
        if args.audit:
            report["remove_one_frame"] = audit(data)
        print(json.dumps(report, indent=2))
    except (OSError, KeyError, ValueError, TypeError) as err:
        parser.error(str(err))
