"""Score deterministic MoveLess inspection trees. See SCORING.md."""
import argparse
import json
from pathlib import Path
from statistics import mean

from check_joint import audit_policy, solve


def unique(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f'Duplicate key {key!r}')
        result[key] = value
    return result


def read(path):
    return json.loads(path.read_text(encoding='utf-8-sig'), object_pairs_hook=unique)


def validate(tree, scene, cap, seen=()):
    if type(tree) is not dict:
        raise ValueError('Every node must be an object')
    if set(tree) == {'inspect', 'zero', 'one'}:
        i = tree['inspect']
        if type(i) is not int or not 0 <= i < len(scene['hidden']):
            raise ValueError('Unknown inspection')
        if i in seen or len(seen) >= cap:
            raise ValueError('Repeated inspection or inspection cap exceeded')
        for branch in ('zero', 'one'):
            validate(tree[branch], scene, cap, seen + (i,))
    elif set(tree) == {'move'}:
        edit = tree['move']
        if (type(edit) is not list or len(edit) > scene['budget'] or
                any(type(j) is not int or not 0 <= j < len(scene['objects'])
                    for j in edit) or len(set(edit)) != len(edit)):
            raise ValueError('Expected distinct object indices within budget')
    elif set(tree) == {'impossible'} and tree['impossible'] is True:
        return
    elif set(tree) == {'abstain'} and tree['abstain'] is True:
        return
    else:
        raise ValueError('Unknown node or missing fields')


def evaluate(tree, sets, cap):
    """Split all worlds at each inspection. A certificate covers a whole leaf."""
    opts = [set(row) for row in sets]
    n = len(opts)
    oracle = audit_policy(sets)
    worlds = [None] * n

    def visit(node, compatible, depth, first=None):
        common = set.intersection(*(opts[w] for w in compatible))
        if first is None and common:
            first = depth
        if 'inspect' in node:
            bit = 1 << node['inspect']
            for value, name in enumerate(('zero', 'one')):
                visit(node[name], [w for w in compatible if bool(w & bit) == value],
                      depth + 1, first)
            return
        answer = (None if 'abstain' in node else -1 if 'impossible' in node
                  else sum(1 << j for j in node['move']))
        for w in compatible:
            worlds[w] = dict(world=w, views=depth, mask=answer,
                             correct=answer in opts[w], certified=answer in common,
                             redundant_views=0 if first is None else depth - first)

    visit(tree, list(range(n)), 0)
    exact = sum(w['correct'] for w in worlds)
    certified = sum(w['certified'] for w in worlds)
    abstained = sum(w['mask'] is None for w in worlds)
    views = mean(w['views'] for w in worlds)
    pairs = {'disjoint': [], 'overlap': []}
    for a in range(n):
        for i in range(n.bit_length() - 1):
            b = a ^ (1 << i)
            if a < b:
                kind = 'disjoint' if opts[a].isdisjoint(opts[b]) else 'overlap'
                pairs[kind].append(worlds[a]['correct'] and worlds[b]['correct'])
    rates = dict(accuracy=exact/n, certified_coverage=certified/n,
                 abstention_rate=abstained/n, uncertified_answers=(n-certified-abstained)/n,
                 correct_guesses=(exact-certified)/n, mean_views=views,
                 redundant_views=mean(w['redundant_views'] for w in worlds),
                 accuracy_ceiling=oracle['correct'][min(cap, n.bit_length()-1)]/n,
                 coverage_ceiling=oracle['certified'][min(cap, n.bit_length()-1)]/n,
                 excess_views=views-oracle['expected'] if certified == n else None)
    for kind, values in pairs.items():
        rates[kind+'_pair_accuracy'] = mean(values) if values else None
    return dict(metrics=rates, worlds=worlds,
                pair_counts={k: len(v) for k, v in pairs.items()})


def score(scenes, predictions, cap, reference=None):
    ids = {s['id'] for s in scenes}
    if not scenes or len(ids) != len(scenes):
        raise ValueError('Scene list must be nonempty and have unique IDs')
    if type(predictions) is not dict or set(predictions) != ids:
        raise ValueError('Supply exactly one tree per scene ID')
    if type(cap) is not int or not 0 <= cap <= 4:
        raise ValueError('Cap must be an integer from 0 to 4')
    if reference is not None and (type(reference) is not dict or set(reference) != ids):
        raise ValueError('Reference IDs differ from scenes')
    for scene in scenes:
        name = scene['id']
        try:
            validate(predictions[name], scene, cap)
        except ValueError as error:
            raise ValueError(f'{name}: {error}') from error
    results = {}
    for scene in scenes:
        name = scene['id']
        sets = solve(scene) if reference is None else reference[name]['sets']
        if len(sets) != (1 << len(scene['hidden'])):
            raise ValueError(f'{name}: wrong number of reference worlds')
        results[name] = evaluate(predictions[name], sets, cap)
    metrics = [v['metrics'] for v in results.values()]
    macro, counts = {}, {}
    for key in metrics[0]:
        values = [m[key] for m in metrics if m[key] is not None]
        macro[key] = mean(values) if values else None
        counts[key] = len(values)
    return dict(cap=cap, macro=macro, contributing_scenes=counts, scenes=results)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('scenes', type=Path)
    p.add_argument('predictions', type=Path, nargs='?')
    p.add_argument('--reference', type=Path, help='Trusted output of check_joint.py --policy')
    p.add_argument('--cap', type=int, choices=range(5), default=4)
    p.add_argument('--example', action='store_true', help='Emit always-impossible baseline')
    args = p.parse_args()
    try:
        scenes = read(args.scenes)
        if args.example:
            print(json.dumps({s['id']: {'impossible': True} for s in scenes}, indent=2))
            return
        if not args.predictions:
            p.error('Provide predictions or use --example')
        result = score(scenes, read(args.predictions), args.cap,
                       read(args.reference) if args.reference else None)
        print(json.dumps(result, indent=2, allow_nan=False))
    except (OSError, KeyError, TypeError, ValueError, RecursionError) as error:
        p.error(str(error))


if __name__ == '__main__':
    main()
