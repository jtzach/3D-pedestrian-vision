"""Paired error analysis of already parsed Route Plan letter sequences.

Use the official evaluator for benchmark results. Here one record is one
question, with a preassigned home or source group. A missing prediction is
counted as incorrect. Do not feed this program's label file to a model.
"""
import argparse
import json
import random
from collections import Counter, defaultdict
from pathlib import Path


def letters(a):
    if not (isinstance(a, list) and a and all(isinstance(s, str)
            and len(s) == 1 and 'A' <= s <= 'Z' for s in a)):
        raise ValueError('Expected an ordered nonempty array of uppercase letters')
    return tuple(a)


def read_rows(data):
    if not isinstance(data, list):
        raise ValueError("Input must be an array of rows")
    by_id = {}
    for row in data:
        if not isinstance(row, dict) or not isinstance(row.get('id'), str) or not row['id'].strip():
            raise ValueError("Each row needs a string id")
        if row['id'] in by_id:
            raise ValueError('Duplicate question id')
        by_id[row['id']] = row
    return by_id


def counts(pred, truth):
    if pred is None or pred.get('answer') is None or pred.get('answer') == []:
        return False, "missing"
    choice = letters(pred['answer'])
    for k, (p, t) in enumerate(zip(choice, truth), start=1):
        if p != t:
            return False, str(k)
    if len(choice) != len(truth):
        return False, "length"
    return True, None


def paired(labels, baseline, method, samples=2000, seed=7):
    gold, base, test = map(read_rows, (labels, baseline, method))
    if not gold:
        raise ValueError('Empty evaluation set')
    if set(base).union(test).difference(gold):
        raise ValueError('Unexpected prediction ids')
    if samples < 100:
        raise ValueError('Need at least 100 bootstrap draws')
    outcomes = dict(wins=0, losses=0, both_correct=0, both_incorrect=0)
    by_group = defaultdict(lambda: [0, 0])
    errors = {'baseline': Counter(), 'method': Counter()}
    flags = {(False, False): "neither", (True, False): "baseline_only",
             (False, True): "method_only", (True, True): "both"}
    by_fallback = {name: dict(outcomes) for name in flags.values()}
    mismatched_fallbacks = 0
    for qid, row in gold.items():
        name = row.get('group')
        if not isinstance(name, str) or not name.strip():
            raise ValueError('A source group is required for every question')
        truth = letters(row['answer'])
        a, b = base.get(qid), test.get(qid)
        pair = tuple((item or {}).get('fallback', False) for item in (a, b))
        if any(type(value) is not bool for value in pair):
            raise ValueError('fallback must be boolean')
        if all(pair) and (a.get("answer") or None) != (b.get("answer") or None):
            mismatched_fallbacks += 1
        left, e1 = counts(a, truth)
        right, e2 = counts(b, truth)
        if e1:
            errors['baseline'][e1] += 1
        if e2:
            errors['method'][e2] += 1
        key = ('both_correct' if left else 'both_incorrect') if left == right else ('wins' if right else 'losses')
        outcomes[key] += 1
        by_fallback[flags[pair]][key] += 1
        by_group[name][0] += int(right) - int(left)
        by_group[name][1] += 1
    n = len(gold)
    delta = outcomes['wins'] - outcomes['losses']
    common = sum(by_fallback["both"].values())
    result = dict(questions=n, groups=len(by_group), **outcomes,
                  baseline_percent=100 * (outcomes['both_correct'] + outcomes['losses']) / n,
                  method_percent=100 * (outcomes['both_correct'] + outcomes['wins']) / n,
                  delta_points=100 * delta / n,
                  baseline_fallbacks=common + sum(by_fallback["baseline_only"].values()),
                  method_fallbacks=common + sum(by_fallback["method_only"].values()),
                  outcomes_by_fallback=by_fallback, shared_fallback_disagreements=mismatched_fallbacks,
                  first_mismatch=errors, group_delta_and_size=dict(by_group),
                  cluster_interval_95=None)
    # Suppress the interval on very small demonstrations. Ten clusters is a
    # reporting convention here, not a guarantee of statistical precision.
    if len(by_group) >= 10:
        rng = random.Random(seed)
        groups = [by_group[k] for k in sorted(by_group)]
        draws = []
        for _ in range(samples):
            selected = rng.choices(groups, k=len(groups))
            draws.append(100 * sum(d for d, _ in selected) / sum(q for _, q in selected))
        draws.sort()
        result.update(cluster_interval_95=[draws[int((samples - 1) * p)] for p in (.025, .975)],
                      resamples=samples, seed=seed)
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ['labels', 'baseline', 'method']:
        parser.add_argument(key, type=Path)
    args = parser.parse_args()
    try:
        results = paired(*(json.loads(path.read_text(encoding="utf-8-sig"))
                         for path in (args.labels, args.baseline, args.method)))
    except (OSError, ValueError, KeyError) as err:
        parser.error(str(err))
    print(json.dumps(results, indent=2))
