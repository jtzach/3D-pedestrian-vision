"""Regression and randomized differential tests for the Python reference."""
from itertools import combinations, permutations
from random import Random
from unittest import TestCase, main

from check_joint import audit_policy, order_possible, solve
from score import score, unique


def example(grid, agents, objects=(), hidden=(), budget=2):
    return dict(grid=grid, agents=agents, objects=objects, hidden=hidden,
                budget=budget, id='unit')


def single_paths(grid, agent):
    """Deliberately simple path enumerator for tiny-board checks."""
    x0, y0, gx, gy, deadline, cap = agent

    def walk(path, previous, left):
        x, y = path[-1]
        if (x, y) == (gx, gy):
            yield path
            return
        if len(path) > deadline:
            return
        for dx, dy in [(0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)]:
            xx, yy = x + dx, y + dy
            if not (0 <= xx < len(grid[0]) and 0 <= yy < len(grid)):
                continue
            if grid[yy][xx] == '#':
                continue
            turn = 0
            new = previous
            if dx or dy:
                new = (dx, dy)
                if previous is not None:
                    turn = 1 - previous[0] * dx - previous[1] * dy
            if turn <= left:
                yield from walk(path + [(xx, yy)], new, left - turn)

    return list(walk([(x0, y0)], None, cap))


def compatible(first, second):
    end = max(len(first), len(second))
    a = first + [first[-1]] * (end - len(first))
    b = second + [second[-1]] * (end - len(second))
    return (all(x != y for x, y in zip(a, b)) and
            all(a[t] != b[t-1] or b[t] != a[t-1] for t in range(1, end)))


class Routing(TestCase):
    def test_follow_and_wait(self):
        following = [(0, 0, 2, 0, 2, 0), (1, 0, 3, 0, 2, 0)]
        self.assertEqual(solve(example(['....'], following)), [[0]])
        cross = [(0, 1, 2, 1, 2, 0), (1, 0, 1, 2, 3, 0)]
        self.assertEqual(solve(example(['...'] * 3, cross)), [[0]])
        cross[1] = (1, 0, 1, 2, 2, 0)
        self.assertEqual(solve(example(['...'] * 3, cross)), [[-1]])

    def test_goal_remains_occupied(self):
        parked = [(1, 0, 1, 0, 0, 0), (0, 0, 2, 0, 3, 0)]
        self.assertEqual(solve(example(['...'], parked)), [[-1]])

    def test_cannot_swap(self):
        pair = [(0, 0, 1, 0, 5, 5), (1, 0, 0, 0, 5, 5)]
        self.assertEqual(solve(example(['..'], pair)), [[-1]])

    def test_bay_reversal_costs_two(self):
        grid = ['###.###', '.......']
        pair = [(0, 1, 6, 1, 8, 4), (6, 1, 0, 1, 8, 0)]
        self.assertEqual(solve(example(grid, pair, hidden=[(3, 0)])), [[0], [-1]])
        self.assertEqual(solve(example(['##.####', '.......'], pair)), [[-1]])
        pair[0] = (0, 1, 6, 1, 8, 3)
        self.assertEqual(solve(example(grid, pair)), [[-1]])

    def test_alternative_positions_change_initial_world(self):
        pair = [(0, 0, 4, 0, 4, 0), (0, 2, 4, 2, 4, 0)]
        scene = example(['.....'] * 3, pair, hidden=[(2, 1)])
        self.assertEqual(solve(scene), [[0], [0]])
        scene['alternates'] = [(3, 0)]
        self.assertEqual(solve(scene), [[-1], [0]])

    def test_random_pairwise_path_exhaustion(self):
        rnd = Random(23)
        for _ in range(300):
            points = [(x, y) for x in range(4) for y in range(3)]
            spots = rnd.sample(points, 4)
            grid = [''.join('.' if (x, y) in spots or rnd.random() > .31 else '#'
                            for x in range(4)) for y in range(3)]
            agents = [(*spots[k], *spots[k+1], rnd.randrange(2, 6), rnd.randrange(5))
                      for k in (0, 2)]
            a, b = [single_paths(grid, agent) for agent in agents]
            expected = any(compatible(i, j) for i in a for j in b)
            scene = example(grid, agents)
            self.assertEqual(solve(scene), [[0] if expected else [-1]], scene)


class Inspection(TestCase):
    def test_shared_tied_answer(self):
        policy = audit_policy([[1, 2], [2, 3], [2], [2, 4]])
        self.assertEqual(policy['expected'], 0)
        self.assertEqual(policy['best'], [])
        self.assertEqual(policy['certified'], [4, 4, 4])

    def test_guess_is_different_from_certificate(self):
        policy = audit_policy([[1], [-1], [-1], [-1]])
        self.assertEqual(policy['expected'], 1.5)
        self.assertEqual(policy['correct'], [3, 3, 4])
        self.assertEqual(policy['certified'], [0, 2, 4])
        self.assertEqual(policy['false_corner_certificates'], 0)

    def test_adaptive_observation(self):
        # Bit 0 determines which of the other bits is useful.
        sets = [[(w >> (1 + (w & 1))) & 1] for w in range(8)]
        policy = audit_policy(sets)
        self.assertEqual(policy['best'], [0])
        self.assertEqual(policy['expected'], 2)
        self.assertEqual(policy['fixed'], 2.5)
        self.assertEqual(policy['random'], 2.5)
        self.assertEqual(policy['correct'], [4, 6, 8, 8])
        self.assertEqual(policy['certified'], [0, 0, 8, 8])

    def test_disagreeing_middle_worlds(self):
        policy = audit_policy([[0], [1], [1], [0]])
        self.assertEqual(policy['false_corner_certificates'], 1)
        self.assertEqual(policy['partial_states'], 9)


class Scoring(TestCase):
    scene = example(['.....'] * 3, [(0, 0, 4, 0, 4, 0), (0, 2, 4, 2, 4, 0)],
                    hidden=[(2, 0), (2, 1)])

    def run_tree(self, tree, cap=1):
        return score([self.scene], {'unit': tree}, cap)['macro']

    def test_correct_guess_has_no_certificate(self):
        m = self.run_tree({'move': []})
        self.assertEqual(m['accuracy'], .5)
        self.assertEqual(m['correct_guesses'], .5)
        self.assertEqual(m['certified_coverage'], 0)
        self.assertIsNone(m['excess_views'])

    def test_optimal_and_redundant_tree(self):
        tree = {'inspect': 0, 'zero': {'move': []}, 'one': {'impossible': True}}
        m = self.run_tree(tree)
        self.assertEqual(m['certified_coverage'], 1)
        self.assertEqual(m['disjoint_pair_accuracy'], 1)
        self.assertEqual(m['excess_views'], 0)
        extra = {'inspect': 1, 'zero': tree, 'one': tree}
        self.assertEqual(self.run_tree(extra, 2)['excess_views'], 1)
        self.assertEqual(self.run_tree({'abstain': True})['accuracy'], 0)

    def test_reject_incomplete_or_invalid_submission(self):
        for bad in [{'move': [True]}, {'move': [0, 0]}, {'impossible': False},
                    {'inspect': 0, 'zero': {'abstain': True}},
                    {'inspect': 0, 'zero': {'move': []}, 'one': {'abstain': True}}]:
            with self.assertRaises(ValueError):
                self.run_tree(bad, cap=0)
        with self.assertRaises(ValueError):
            score([self.scene], {}, 1)
        with self.assertRaises(ValueError):
            unique([('k', 0), ('k', 1)])


class Moving(TestCase):
    def test_order_and_hidden_sweep(self):
        grid = ['...', '...', '...', '...']
        agents = [(0, 0, 2, 0, 2, 0), (0, 3, 2, 3, 2, 0)]
        # Object 1 must move before 0. Hidden blockage on its sweep prevents it.
        carts = [(1, 0, 0, 1), (1, 1, 0, 1)]
        self.assertEqual(solve(example(grid, agents, carts, [(1, 2)])), [[3], [-1]])
        self.assertEqual(solve(example(grid, agents, carts, budget=1)), [[-1]])

    def test_tied_clearance_options(self):
        grid = ['.....', '.....', '..#..', '.....', '.....', '.....']
        pair = [(0, 2, 4, 2, 6, 3), (0, 5, 4, 5, 4, 0)]
        edits = [(2, 1, 0, -1), (2, 3, 0, 1)]
        self.assertEqual(solve(example(grid, pair, edits)), [[1, 2]])

    def test_precedence_vs_permutations(self):
        rnd = Random(24)
        for _ in range(80):
            starts = rnd.sample(range(12), 5)
            ends = [rnd.choice([t for t in range(12) if t != s]) for s in starts]
            sweeps = [set(range(min(s,t), max(s,t)+1)) - {s} for s,t in zip(starts, ends)]
            def execute(order):
                current = set(starts)
                for i in order:
                    if not current.isdisjoint(sweeps[i]):
                        return False
                    current.remove(starts[i])
                    current.add(ends[i])
                return True
            for k in range(6):
                for moved in combinations(range(5), k):
                    self.assertEqual(order_possible(moved, starts, ends, sweeps),
                                     any(execute(order) for order in permutations(moved)))


if __name__ == '__main__':
    main()
