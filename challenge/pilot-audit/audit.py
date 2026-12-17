"""Audit the 784-case MoveLess development pilot using only Python's standard library.

Run `python audit.py` or `python audit.py /path/to/generated/local`.
Only queries.jsonl and rooms.jsonl are used to make predictions. The key and
saved baselines are loaded afterward to score and cross-check predictions.
"""
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path
from statistics import mean


DEFAULT = Path(__file__).resolve().parents[2] / 'moveless-pilot' / 'local'


def read(folder, name):
    rows = {}
    with (folder / f'{name}.jsonl').open(encoding='utf-8-sig') as source:
        for line in source:
            row = json.loads(line)
            assert row['id'] not in rows
            rows[row['id']] = row
    return rows


def strip(trip):
    """Swept area of the prescribed 2 m straight trip, in millimetres."""
    x, z, axis, width = trip
    r = width // 2
    assert axis in ('x', 'z') and width in (600, 700)
    return (x - r, z - r, x + r + (2000 if axis == 'x' else 0),
            z + r + (2000 if axis == 'z' else 0))


def intersects(a, b):
    return (a[2] > b[0] and b[2] > a[0] and
            a[3] > b[1] and b[3] > a[1])


def predict(room, query):
    """Try at most one command. No search over paths or candidate edit lists."""
    corridor = strip(query['target'])
    boxes = room['objects']
    blockers = [j for j, b in enumerate(boxes) if intersects(corridor, b)]
    assert blockers, 'The pilot includes blocked target strips only'
    if len(blockers) != 1:
        return None, 'multiple blockers'
    j = blockers[0]
    if j not in room['movable']:
        return None, 'fixed blocker'
    box = boxes[j]
    # Moving parallel to the route cannot clear a blocker. Both endpoints
    # were free, so reaching beyond either endpoint needs >= 60 cm.
    k = 1 if query['target'][2] == 'x' else 0
    # A strip is at least 60 cm across, and the budget is only 20 cm.
    # Consequently at most one of the two perpendicular exits is in range.
    delta, sign = min((corridor[k + 2] - box[k], +1),
                      (box[k + 2] - corridor[k], -1))
    margin = query['error_mm']
    cm = (delta + margin + 9) // 10
    if cm > 20:
        return None, 'over budget'
    direction = ('+' if sign > 0 else '-') + 'xz'[k]
    move = (j, direction, cm)
    envelope = list(box)
    envelope[k] += sign * 10 * cm - margin
    envelope[k + 2] += sign * 10 * cm + margin
    assert not intersects(envelope, corridor)
    sweep = list(box)
    sweep[k] = min(sweep[k], envelope[k])
    sweep[k + 2] = max(sweep[k + 2], envelope[k + 2])
    boundary = room['bounds']
    if sweep[k] < boundary[k] or sweep[k + 2] > boundary[k + 2]:
        return move, 'wall'
    if any(i != j and intersects(sweep, b) for i, b in enumerate(boxes)):
        return move, 'other furniture'
    # A longer shift cannot pass right through an initially clear protected
    # strip. At 60 cm or wider it exceeds the maximum shift.
    if any(intersects(envelope, strip(t)) for t in room['protected']):
        return move, 'protected conflict'
    return move, 'solved'


def action(row):
    if row['status'] == 'infeasible':
        return None
    assert row['status'] == 'move'
    return (row['object'], row['direction'], row['cm'])


def minima(entry):
    legal = [tuple(a[:3]) for a in entry['actions'] if a[3] == 0]
    if not legal:
        return {None}
    cost = min(a[2] for a in legal)
    return {a for a in legal if a[2] == cost}


def audit(folder):
    rooms, queries = read(folder, 'rooms'), read(folder, 'queries')
    methods = ('reject', 'strip only', 'plus sweep', 'plus protection')
    predictions = {name: {} for name in methods}
    reasons = Counter()
    by_room = defaultdict(list)
    by_trip = defaultdict(dict)
    for qid, q in queries.items():
        rid = q['room']
        move, reason = predict(rooms[rid], q)
        reasons[reason] += 1
        predictions['reject'][qid] = None
        predictions['strip only'][qid] = move
        predictions['plus sweep'][qid] = move if reason in ('solved', 'protected conflict') else None
        predictions['plus protection'][qid] = move if reason == 'solved' else None
        by_room[rid].append(qid)
        pair = by_trip[rid, *q['target']]
        assert q['error_mm'] not in pair
        pair[q['error_mm']] = qid
    assert all(set(pair) == {0, 20} for pair in by_trip.values())

    # Scoring only. Match all saved controls and credit every tied optimum.
    key = read(folder, 'key')
    assert set(queries) == set(key)
    for name, file in [('reject', 'no_move'), ('plus sweep', 'target_only'),
                       ('plus protection', 'optimum')]:
        actual = {k: action(row) for k, row in read(folder, file).items()}
        assert predictions[name] == actual, f'Disagreement with {file}'
    accepted = {k: minima(entry) for k, entry in key.items()}
    good = {k for k in queries if None not in accepted[k]}
    conflicts = {k for k in queries if k not in good and key[k]['actions']}
    other = set(queries) - good - conflicts
    print('MoveLess development pilot audit')
    print(f'{len(queries)} queries, {len(by_trip)} trip pairs, {len(by_room)} rooms')
    print('Each trip is evaluated with exact placement and +/-20 mm axial error.')
    print('Exact query success = any minimum protective edit or correct infeasibility.')
    print('The optional pilot score averages three class rates within each error setting.')
    print('These are diagnostics on supplied geometry, not learned model results.')
    print()
    print('Single-candidate rule, queries by first stopping condition')
    for cause, n in reasons.most_common():
        print(f'  {n:4}  {cause}')
    print('Candidate commands considered:', sum(x is not None for x in predictions['strip only'].values()))
    print('Saved baseline agreement verified for reject, plus sweep and plus protection.')
    print()
    print('Method            exact       room mean   both in pair    minima    harmful   macro 0 / 20 mm')
    for name, preds in predictions.items():
        hit = {k for k, pred in preds.items() if pred in accepted[k]}
        room_mean = mean(len(hit.intersection(ids)) / len(ids) for ids in by_room.values())
        both = sum(all(k in hit for k in pair.values()) for pair in by_trip.values())
        harmful = sum(any(tuple(a[:3]) == preds[k] and a[3] for a in key[k]['actions']) for k in queries)
        macros = []
        for mm in (0, 20):
            ids = {k for k in queries if queries[k]['error_mm'] == mm}
            macros.append(mean(len(hit & cls & ids) / len(cls & ids) for cls in (good, conflicts, other)))
        print(f'{name:16} {len(hit):3} ({len(hit)/len(queries):6.2%}) {room_mean:9.2%}'
              f'     {both:3}/{len(by_trip)}      {len(good & hit):2}/{len(good)}      {harmful:2}'
              f'       {macros[0]:6.2%} / {macros[1]:6.2%}')
    print()
    print('A harmful command clears the target but blocks at least one protected trip.')
    print('The "strip only" method checks obstacle eligibility, overlap and the move budget.')
    print('"Plus sweep" also checks walls and furniture. It replicates the target-only control.')
    print('"Plus protection" also checks all prescribed protected trip strips.')
    print()
    print('Outcomes by room, anonymized and sorted by query count')
    print('Room    queries   solved 0/20 mm   conflicts 0/20 mm')
    totals = Counter()
    for rank, ids in enumerate(sorted(by_room.values(), key=len, reverse=True), 1):
        tally = Counter((queries[k]['error_mm'], k in good, k in conflicts) for k in ids)
        totals.update(tally)
        a, b = tally[0,True,False], tally[0,False,True]
        c, d = tally[20,True,False], tally[20,False,True]
        print(f'R{rank:02}     {len(ids):4}       {a:2} / {c:2}            {b:2} / {d:2}')
    print(f'Total   {len(queries):4}       {totals[0,True,False]:2} / {totals[20,True,False]:2}'
          f'            {totals[0,False,True]:2} / {totals[20,False,True]:2}')
    print('Rooms with no solvable tasks:', sum(not good.intersection(ids) for ids in by_room.values()))
    modes = Counter((pair[0] in good, pair[20] in good) for pair in by_trip.values())
    print('Trip pairs changing solvability under error:', modes[True,False] + modes[False,True])
    print('Trip pairs with infeasibility in both conditions:', modes[False,False])
    print('Trip pairs with legal repairs in both conditions:', modes[True,True])
    final = predictions['plus protection']
    sigs = Counter((queries[k]['room'], queries[k]['error_mm'], final[k]) for k in good)
    print('Distinct (room, error, optimal command) tuples among solvable cases:', len(sigs))
    print('Solvable queries sharing the same tuple with another query:', sum(n for n in sigs.values() if n > 1))
    print('Distinct key action lists including the empty list:', len({str(entry['actions']) for entry in key.values()}))
    print('Queries admitting tied cheapest legal commands:', sum(len(a) > 1 for a in accepted.values()))
    print('A query-random split would commonly separate the two error variants of one trip.')
    print('Keep paired and overlapping probes together. Hold out buildings, including near-duplicates.')


if __name__ == '__main__':
    audit(Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT)
