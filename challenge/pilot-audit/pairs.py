"""Paired counterfactual diagnostics for MoveLess, without third-party packages.

Run `python pairs.py` or `python pairs.py /path/to/generated/local` after
generating the pilot. Only aggregate outputs are printed.
"""
import sys
from collections import Counter, defaultdict
from pathlib import Path
from statistics import mean

from audit import DEFAULT, read, strip, intersects


ZERO = (None, '', 0)
AXIS = ('x', 'z')


def valid_poses(room, error):
    """Rebuild the physical edits that leave every protected strip clear."""
    walls = room['bounds']
    objects = room['objects']
    protected = [strip(t) for t in room['protected']]
    yield ZERO, objects
    for j in room['movable']:
        origin = objects[j]
        others = [b for i, b in enumerate(objects) if i != j]
        for axis in (0, 1):
            for sign in (-1, 1):
                direction = ('+' if sign > 0 else '-') + AXIS[axis]
                for cm in range(1,21):
                    box = list(origin)
                    box[axis] += sign * 10 * cm - error
                    box[axis+2] += sign * 10 * cm + error
                    sweep = list(origin)
                    sweep[axis] = min(box[axis], origin[axis])
                    sweep[axis+2] = max(box[axis+2], origin[axis+2])
                    if sweep[axis] < walls[axis] or sweep[axis+2] > walls[axis+2]:
                        continue
                    if any(intersects(sweep,b) for b in others):
                        continue
                    if any(intersects(box, route) for route in protected):
                        continue
                    yield (j, direction, cm), [*others, box]


def valid_edits(poses, target):
    route = strip(target)
    return frozenset(a for a, scene in poses if all(not intersects(route, b) for b in scene))


def best(options):
    if not options:
        return frozenset()
    cost = min(a[2] for a in options)
    return frozenset(a for a in options if a[2] == cost)


def difference(pairs, label):
    """Compare two sets of valid actions for every matched origin and target."""
    counts = Counter()
    lost, both, touched = set(), set(), set()
    gaps = Counter()
    overlap = []
    for identity, (left,right) in pairs.items():
        touched.add(identity[0])
        assert right <= left, 'Increasing width or placement error cannot open a blocked strip'
        if not right:
            if left:
                lost.add(identity)
            else:
                counts['neither'] += 1
            continue
        both.add(identity)
        a = best(left)
        b = best(right)
        counts['common-valid'] += bool(left & right)
        counts['common-best'] += bool(a & b)
        counts['ties'] += len(a) > 1 or len(b) > 1
        counts['easy-min-works'] += bool(a & right)
        counts['hard-min-works'] += bool(b & left)
        gaps[min(x[2] for x in b) - min(x[2] for x in a)] += 1
        overlap.append(len(left & right)/len(left | right))
    print()
    print(label)
    print(f'  Matched pairs: {len(pairs)} in {len(touched)} rooms')
    print(f'  Neither solvable: {counts["neither"]}')
    print(f'  Left only: {len(lost)} in {len({k[0] for k in lost})} rooms')
    print('  Right only: 0 (verified set inclusion)')
    print(f'  Both solvable: {len(both)} in {len({k[0] for k in both})} rooms')
    if both:
        print('  Among jointly solvable pairs')
        print(f'    Common valid action: {counts["common-valid"]}, common optimal action: {counts["common-best"]}')
        print(f'    Ties in either condition: {counts["ties"]}')
        print(f'    Left optimum still works on right: {counts["easy-min-works"]}')
        print(f'    Right optimum still works on left: {counts["hard-min-works"]}')
        print('    Mean Jaccard overlap across valid command sets:', f'{mean(overlap):.3f}')
        print('    Minimum cost change, cm -> pairs:', dict(sorted(gaps.items())))
    return lost,both


def analyze(folder):
    rooms, queries, key = [read(folder,name) for name in ('rooms','queries','key')]
    commands = {(rid,e):list(valid_poses(room,e))
                for rid,room in rooms.items() for e in (0,20)}
    by_width = defaultdict(dict)
    by_error = defaultdict(dict)
    conflicts = defaultdict(set)
    for qid, q in queries.items():
        rid, target, e = q['room'], q['target'], q['error_mm']
        x, z, axis, width = target
        values = valid_edits(commands[rid,e],target)
        assert ZERO not in values
        assert values == {tuple(a[:3]) for a in key[qid]['actions'] if a[3] == 0}
        assert (width,e) not in by_width[rid,x,z,axis]
        by_width[rid,x,z,axis][width,e] = values
        by_error[rid,x,z,axis,width][e] = values
        if not values and key[qid]['actions']:
            conflicts[e].add((rid,x,z,axis,width))
    assert len(queries) == len(key) == 2*len(by_error)
    assert all(set(s) == {0,20} for s in by_error.values())
    # Protected strips supply the missing zero-action controls. Since legal
    # poses preserve all protected strips, every legal pose also preserves one.
    for rid,room in rooms.items():
        for trip in room['protected']:
            x, z, axis, width = trip
            assert all(not intersects(strip(trip),b) for b in room['objects'])
            for e in (0,20):
                assert (width,e) not in by_width[rid,x,z,axis]
                by_width[rid,x,z,axis][width,e] = frozenset(a for a,_ in commands[rid,e])
    groups = defaultdict(list)
    for identity, opts in by_width.items():
        status = tuple('missing' if (w,0) not in opts else
                       'open' if ZERO in opts[w,0] else 'blocked' for w in (600,700))
        if status[1] == 'missing':
            rid,x,z,axis = identity
            endpoints = [(x,z), (x+2000*(axis=='x'),z+2000*(axis=='z'))]
            assert any(intersects((a-350,b-350,a+350,b+350),o)
                       for a,b in endpoints for o in rooms[rid]['objects'])
        groups[status].append(identity)
    print('MoveLess | paired action-set audit')
    print(f'All valid command sets independently regenerated and matched on {len(queries)} pilot queries.')
    print('These are simulated trips on supplied projected geometry, not observed pedestrian journeys.')
    print('A command is the object index, signed axis and distance. Zero is available only on open trips.')
    print('An infeasible task has an empty valid action set. It is not a zero-movement solution.')
    print('Pair by room, origin and direction. The destination is 2 m away.')
    print(f'Origins with directions: {len(by_width)} in the {len(rooms)} retained rooms')
    for status, rows in sorted(groups.items()):
        print(f'  60 cm {status[0]}, 70 cm {status[1]}: {len(rows)}')
    print('Missing means the larger footprint lacks a collision-free endpoint, not a scored failure.')
    print('Only rooms contributing blocked targets are present. Width tests condition on both endpoints being usable.')
    print('Error comparisons hold width fixed. Width comparisons hold error fixed.')
    errors = {k:(opts[0],opts[20]) for k,opts in by_error.items()}
    err_loss, _ = difference(errors,'Placement error from exact to +/-2 cm, blocked targets')
    def match(status,e):
        return {k:(by_width[k][600,e],by_width[k][700,e]) for k in groups[status]}
    blocked = ('blocked','blocked')
    difference(match(blocked,0),'Width from 60 cm to 70 cm, blocked at both widths, exact placement')
    wid_loss, _ = difference(match(blocked,20),'Width from 60 cm to 70 cm, blocked at both widths, +/-2 cm error')
    for e in (0,20):
        difference(match(('open','blocked'),e),f'Extra zero-edit controls at 60 cm, blocked at 70 cm, error bound {e} mm')
    print()
    print('Family-level check')
    overlap = err_loss & {(*k,700) for k in wid_loss}
    print('Shared loss families between placement and width comparisons:',len(overlap))
    print('Conflicts under +/-2 cm error (target alone remains repairable):',len(conflicts[20]))
    print('Loss families that are also conflicts under +/-2 cm error:',len(err_loss & conflicts[20]))
    print('Loss families that become impossible even for the target alone:',len(err_loss - conflicts[20]))
    counts = Counter(tuple(bool(by_width[k][w,e]) for w in (600,700) for e in (0,20))
                     for k in groups[blocked])
    print('Joint solvability patterns in the blocked-at-both subset')
    print('  Order: 60 exact, 60 robust, 70 exact, 70 robust. Y = solvable.')
    for bits, count in counts.most_common():
        print(' ', ''.join('Y' if x else 'N' for x in bits), count)
    print('A single valid action may solve both conditions yet fail minimum-cost scoring on one.')
    print('These paired counts reuse probes and rooms. They do not measure prevalence in buildings.')


if __name__ == '__main__':
    analyze(Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT)
