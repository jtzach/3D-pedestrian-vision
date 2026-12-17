"""Independent exact checker for the two-traveller MoveLess grid cases.

Run: python -B check_joint.py scenes.json > optima.json
     python -B check_joint.py scenes.json --policy > audit.json

Input is a JSON list of scenes. A world number has bit i set for a wall
at hidden[i]. If alternates is present, an unset bit instead places the wall
at alternates[i]. An edit mask has bit j set if object j moves once. The result
maps each scene ID to the tied optimal masks in each world, in numeric order.
The singleton [-1] denotes proven infeasibility and [0] denotes no edit.

Moves finish before travel. A walker's heading persists while waiting. Goals
stay occupied once reached. Following into a vacated cell is allowed, but
swapping positions and shared vertices are forbidden.

This reference uses a precedence graph for edit ordering. It propagates
reachable pairs of heading-aware labels through synchronous time layers,
with lower bounds from two independent reverse breadth-first searches.
Only the Python standard library is needed.
"""
import argparse
import json
from collections import Counter, deque
from functools import lru_cache
from itertools import combinations, permutations, product
from pathlib import Path


def cardinal_graph(width, height):
    """Including blocked cells here lets all worlds reuse the same topology."""
    graph = []
    for cell in range(width * height):
        x, y = cell % width, cell // width
        neighbors = []
        for heading, (a, b) in enumerate(((x + 1, y), (x, y + 1),
                                           (x - 1, y), (x, y - 1))):
            if 0 <= a < width and 0 <= b < height:
                neighbors.append((a + width * b, heading))
        graph.append(neighbors)
    return graph


def reverse_distances(graph, occupied, goal, deadline):
    """Ignore turning restrictions and the second walker for a lower bound."""
    distances = [deadline + 1] * len(graph)
    distances[goal] = 0
    queue = deque([goal])
    while queue:
        p = queue.popleft()
        nd = distances[p] + 1
        if nd > deadline:
            break
        for q, _ in graph[p]:
            if distances[q] > nd and q not in occupied:
                distances[q] = nd
                queue.append(q)
    return distances


def two_walks(graph, occupied, agents):
    """Return whether two simultaneous walks meet both sets of constraints."""
    (s1, g1, d1, k1), (s2, g2, d2, k2) = agents
    if s1 == s2 or g1 == g2 or not occupied.isdisjoint([s1, s2, g1, g2]):
        return False
    dist1 = reverse_distances(graph, occupied, g1, d1)
    if dist1[s1] > d1:
        return False
    dist2 = reverse_distances(graph, occupied, g2, d2)
    if dist2[s2] > d2:
        return False

    def transitions(p, previous, left, goal, distance, ticks):
        if p == goal:
            return [(p, -1, 0)]  # absorbing goal, even after this deadline
        steps = [(p, previous, left)] if distance[p] <= ticks else []
        for q, heading in graph[p]:
            if distance[q] > ticks:  # walls and over-budget walks
                continue
            turns = (0 if previous < 0 else
                     (0, 1, 2, 1)[(previous - heading) % 4])
            if left >= turns:
                steps.append((q, heading, left - turns))
        return steps

    # A solo witness with no waits rules out individual impossibility cheaply.
    # Removing waits preserves turns, and there are no lower arrival bounds.
    def solo(start, goal, dist, deadline, cap):
        @lru_cache(maxsize=None)
        def find(p, previous, left, ticks):
            if p == goal:
                return (p,)
            if dist[p] > ticks:
                return None
            for q, heading in sorted(graph[p], key=lambda v: dist[v[0]]):
                turn = 0 if previous < 0 else (0, 1, 2, 1)[(previous-heading) % 4]
                if left >= turn and dist[q] < ticks:
                    suffix = find(q, heading, left-turn, ticks-1)
                    if suffix:
                        return (p,) + suffix
            return None
        path = find(start, -1, cap, deadline)
        find.cache_clear()
        return path

    p1 = solo(s1, g1, dist1, d1, k1)
    if not p1:
        return False
    p2 = solo(s2, g2, dist2, d2, k2)
    if not p2:
        return False
    end = max(len(p1), len(p2))
    p1 += (g1,) * (end-len(p1))
    p2 += (g2,) * (end-len(p2))
    if all(p1[t] != p2[t] and not (p1[t] == p2[t-1] and p2[t] == p1[t-1])
           for t in range(1, end)):
        return True

    # Each layer contains all reachable states at this tick, except those
    # reached earlier. Earlier arrivals at the same state dominate later
    # ones because the environment is static and all time bounds are upper
    # bounds. They can follow the same suffix starting earlier.
    initial = (s1, -1, k1, s2, -1, k2)
    if s1 == g1 and s2 == g2:
        return True
    frontier = [initial]
    seen = {initial}
    for tick in range(1, max(d1, d2) + 1):
        next_layer = []
        a_cache, b_cache = {}, {}
        for p, h, k, q, j, m in frontier:
            a, b = (p, h, k), (q, j, m)
            if a not in a_cache:
                a_cache[a] = transitions(p, h, k, g1, dist1, d1 - tick)
            if b not in b_cache:
                b_cache[b] = transitions(q, j, m, g2, dist2, d2 - tick)
            for u in a_cache[a]:
                for v in b_cache[b]:
                    if u[0] == v[0] or (u[0] == q and v[0] == p):
                        continue
                    if u[0] == g1 and v[0] == g2:
                        return True
                    child = u + v
                    if child not in seen:
                        seen.add(child)
                        next_layer.append(child)
        if not next_layer:
            return False
        frontier = next_layer
    return False


def order_possible(moved, starts, ends, sweeps):
    """An object crossing a source must move after it has been vacated.

    An object crossing another destination must move before it is occupied.
    All objects move at most once, so these pairwise rules are sufficient.
    A cycle means no serial execution exists.
    """
    before = {i: set() for i in moved}
    for i in moved:
        for j, start in enumerate(starts):
            if i == j:
                continue
            if start in sweeps[i]:
                if j not in before:  # object j would stay put
                    return False
                before[i].add(j)
            if j in before and ends[j] in sweeps[i]:
                before[j].add(i)
    remaining = set(moved)
    while remaining:
        ready = {i for i in remaining if before[i].isdisjoint(remaining)}
        if not ready:
            return False
        remaining -= ready
    return True


def solve(scene):
    rows = scene['grid']
    h, w = len(rows), len(rows[0])
    if any(len(row) != w or set(row) - {'.', '#'} for row in rows):
        raise ValueError('Grid must be rectangular and use only . and #')
    graph = cardinal_graph(w, h)

    def cell(x, y):
        if not (0 <= x < w and 0 <= y < h):
            raise ValueError('Coordinate outside grid')
        return y * w + x

    walls = {cell(x, y) for y, row in enumerate(rows)
             for x, ch in enumerate(row) if ch == '#'}
    agents = [(cell(x, y), cell(gx, gy), dl, tc)
              for x, y, gx, gy, dl, tc in scene['agents']]
    if len(agents) != 2 or any(min(d, k) < 0 for _, _, d, k in agents):
        raise ValueError('Expected two travellers with nonnegative budgets')
    hidden = [cell(x, y) for x, y in scene['hidden']]
    alternates = [cell(x, y) for x, y in scene.get('alternates', [])]
    if 'alternates' in scene and len(alternates) != len(hidden):
        raise ValueError('Each unknown requires exactly one alternative position')
    if len(set(hidden + alternates)) != len(hidden) + len(alternates):
        raise ValueError('Unknown and alternative positions must be distinct')
    starts, ends, sweeps, lengths = [], [], [], []
    for x, y, dx, dy in scene['objects']:
        if bool(dx) == bool(dy):
            raise ValueError('Each motion must be axial and nonzero')
        length = abs(dx) + abs(dy)
        starts.append(cell(x, y))
        lengths.append(length)
        try:
            path = [cell(x + j * (dx // length), y + j * (dy // length))
                    for j in range(1, length + 1)]
        except ValueError:  # edit would leave the board
            path = [-1]
        ends.append(path[-1])
        sweeps.append(set(path))
    if len(set(starts)) != len(starts) or not walls.isdisjoint(starts):
        raise ValueError('Original object positions overlap or meet walls')

    # Candidates sorted by lexicographic cost. The set of traversed tiles
    # also includes the starting positions of stationary and moving items.
    candidates = []
    for k in range(min(scene['budget'], len(starts)) + 1):
        for moved in combinations(range(len(starts)), k):
            swept = set(starts).union(*(sweeps[i] for i in moved))
            if -1 in swept or not walls.isdisjoint(swept):
                continue
            if not order_possible(moved, starts, ends, sweeps):
                continue
            final = {ends[i] if i in moved else s for i, s in enumerate(starts)}
            if len(final) != len(starts):
                continue
            mask = sum(1 << i for i in moved)
            cost = (k, sum(lengths[i] for i in moved))
            candidates.append((cost, mask, swept, final))
    candidates.sort(key=lambda c: (c[0], c[1]))

    @lru_cache(maxsize=8192)
    def feasible(occupied):
        return two_walks(graph, occupied, agents)

    outcomes = []
    for world in range(1 << len(hidden)):
        occupied = walls | {p for i, p in enumerate(hidden) if (world >> i) & 1}
        occupied.update(p for i, p in enumerate(alternates) if not ((world >> i) & 1))
        best, optima = None, []
        for cost, mask, swept, final in candidates:
            if best is not None and cost > best:
                break
            if not occupied.isdisjoint(swept):
                continue
            if feasible(frozenset(occupied | final)):
                optima.append(mask)
                best = cost
        outcomes.append(optima or [-1])
    return outcomes


def audit_policy(optima):
    """Evaluate every partial observation under the uniform world prior.

    An inspection reveals one chosen bit. The expected cost is the minimum
    expected number of inspections until a single answer is optimal in every
    remaining world. Tied masks are interchangeable. The order can adapt to
    each outcome. Integer totals count inspections over worlds, without any
    floating point comparison or arbitrary choice between tied actions.

    correct[b] gives the maximum number of worlds solved under a budget of b
    inspections, allowing guesses. certified[b] maximizes coverage if a policy
    may abstain but must be correct on every world where it gives an answer.
    These are separate policies and may prefer different inspections.
    """
    count = len(optima)
    bits = count.bit_length() - 1
    if count == 0 or count != 1 << bits or any(not row for row in optima):
        raise ValueError('Need a nonempty answer set for each binary world')
    rows = [set(row) for row in optima]
    states = sorted(product([-1, 0, 1], repeat=bits), key=lambda s: s.count(-1))
    inspect_cost, correct, certified, best, shared = {}, {}, {}, {}, {}
    corner_errors = 0
    for state in states:
        worlds = [w for w in range(count) if all(
            bit < 0 or ((w >> k) & 1) == bit for k, bit in enumerate(state))]
        tally = Counter(m for w in worlds for m in rows[w])
        freq = max(tally.values())
        n = len(worlds)
        shared[state] = freq == n
        # A two-corner test is exact for monotone wall additions. It can
        # give a false certificate with paired alternative positions.
        if not shared[state] and rows[worlds[0]] & rows[worlds[-1]]:
            corner_errors += 1
        if shared[state]:
            inspect_cost[state] = 0
            correct[state] = certified[state] = [n] * (bits + 1)
            best[state] = []
            continue
        children = {i: (state[:i] + (0,) + state[i+1:],
                        state[:i] + (1,) + state[i+1:])
                    for i, bit in enumerate(state) if bit == -1}
        totals = {i: n + inspect_cost[u] + inspect_cost[v]
                  for i, (u, v) in children.items()}
        inspect_cost[state] = min(totals.values())
        best[state] = [i for i in children if totals[i] == inspect_cost[state]]
        for scores, initial in ((correct, freq), (certified, 0)):
            scores[state] = [initial] + [
                max(scores[u][b] + scores[v][b] for u, v in children.values())
                for b in range(bits)]

    # A fixed ordering can stop at an informative prefix, but cannot select
    # the next bit according to the observed value of previous bits.
    root = (-1,) * bits
    order_costs = []
    for order in permutations(range(bits)):
        total = 0
        for w in range(count):
            state = root
            for k in order:
                if shared[state]:
                    break
                state = state[:k] + ((w >> k) & 1,) + state[k+1:]
                total += 1
        order_costs.append(total)
    return dict(expected=inspect_cost[root] / count, best=best[root],
                zero=correct[root][0], one=correct[root][min(bits, 1)],
                correct=correct[root], certified=certified[root],
                fixed=min(order_costs) / count,
                random=sum(order_costs) / (count * len(order_costs)),
                false_corner_certificates=corner_errors,
                partial_states=len(states))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('scenes', type=Path)
    parser.add_argument('--policy', action='store_true',
                        help='Also compute exact inspection-policy bounds')
    args = parser.parse_args()
    scenes = json.loads(args.scenes.read_text(encoding='utf-8-sig'))
    if len({s['id'] for s in scenes}) != len(scenes):
        raise ValueError('Duplicate scene ID')
    answer = {}
    for s in scenes:
        sets = solve(s)
        if args.policy:
            policy = audit_policy(sets)
            if 'alternates' not in s and policy['false_corner_certificates']:
                raise AssertionError('Pure obstacle additions violate monotonicity')
            answer[s['id']] = dict(sets=sets, **policy)
        else:
            answer[s['id']] = sets
    print(json.dumps(answer, separators=(',', ':')))


if __name__ == '__main__':
    main()
