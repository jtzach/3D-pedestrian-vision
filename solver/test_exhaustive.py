"""Compare the full decoder with an unpruned walk enumeration on small graphs."""
import unittest
from collections import Counter, defaultdict
from decimal import Decimal
from itertools import product

from route_solver import solve


VECTORS = {"N": (0, 1), "S": (0, -1), "E": (1, 0), "W": (-1, 0)}


def enumerate_walks(case):
    """Keep every successful walk, even if its answer and endpoint recur."""
    nodes = case["nodes"]
    walks = defaultdict(list)

    def matches(name, label):
        return name == label or label in nodes[name]["aliases"]

    def visit(i, at, direction, answer, weight, path):
        if i == len(case["instructions"]):
            if matches(at, case["goal"]):
                walks[answer].append((weight, path, direction))
            return
        kind, value = next(iter(case["instructions"][i].items()))
        dx, dy = direction
        turns = {"L": (-dy, dx), "R": (dy, -dx), "U": (-dx, -dy)}
        for action in value if kind == "slot" else [value]:
            seq = answer + (action,) if kind == "slot" else answer
            if kind != "move" and action in turns:
                visit(i + 1, at, turns[action], seq, weight, path)
                continue
            for edge in case["links"]:
                if edge["from"] != at:
                    continue
                dest = edge["to"]
                a, b = nodes[at], nodes[dest]
                height = b["floor"] - a["floor"]
                if kind == "move":
                    if height or not matches(dest, value):
                        continue
                    x, y = b["x"] - a["x"], b["y"] - a["y"]
                    if x * dy != y * dx or x * dx + y * dy <= 0:
                        continue
                else:
                    if height * {"up": 1, "down": -1}[action] <= 0:
                        continue
                    if "entry" in edge and VECTORS[edge["entry"]] != direction:
                        continue
                face = VECTORS.get(edge.get("exit"), direction)
                score = weight * Decimal(str(edge["confidence"]))
                visit(i + 1, dest, face, seq, score, path + (dest,))

    start = case["start"]
    visit(0, start, VECTORS[case["heading"]], (), Decimal(1), (start,))
    return walks


def cases():
    # B and C share a label AND a bearing. Both can reach the same landing.
    nodes = {
        "A": dict(x=0, y=0, floor=0, aliases=["lobby"]),
        "B": dict(x=1, y=0, floor=0, aliases=["sign"]),
        "C": dict(x=3, y=0, floor=0, aliases=["sign"]),
        "D": dict(x=-1, y=0, floor=0, aliases=["sign"]),
        "E": dict(x=0, y=0, floor=1, aliases=["landing"]),
        "F": dict(x=0, y=2, floor=1, aliases=["sign"]),
    }
    slot = {"slot": ["L", "R", "U", "up", "down"]}
    turn = {"slot": ["L", "R"]}
    sign = {"move": "sign"}
    routes = [
        ([slot, sign], "sign"),
        ([slot, slot, sign], "C"),
        ([turn, sign, {"turn": "U"}, {"move": "lobby"}], "A"),
        ([slot, sign, slot], "landing"),
        ([slot, sign, {"stairs": "up"}, sign], "F"),
        ([slot, sign, slot, slot, sign], "sign"),
        ([slot, slot, {"stairs": "down"}, sign], "D"),
        ([slot, slot, slot], "A"),
        ([sign, slot, sign], "F"),
        ([slot, sign], "lobby"),
    ]
    weights = [(1, 1, 1), (.9, .8, .4), (.3, .7, .9)]
    for scores, stairs, facing in product(weights, ("open", "restricted", "closed"), VECTORS):
        links = []
        for name, score, onward in zip("BCD", scores, (.4, .5, 1)):
            links.append({"from": "A", "to": name, "confidence": score})
            links.append({"from": name, "to": "A", "confidence": onward})
            if stairs != "closed":
                rule = dict(entry="E", exit="N") if stairs == "restricted" else {}
                links.append({"from": name, "to": "E", "confidence": onward, **rule})
        links.extend([
            {"from": "A", "to": "E", "confidence": .8, "entry": "S"},
            {"from": "E", "to": "A", "confidence": .6, "exit": "W"},
            {"from": "E", "to": "F", "confidence": .9},
        ])
        for steps, goal in routes:
            yield dict(source="synthetic", nodes=nodes, links=links, start="A",
                       heading=facing, instructions=steps, goal=goal)


class ExhaustiveTest(unittest.TestCase):
    def test_local_outcome_is_invariant_to_link_and_option_order(self):
        def decision(data):
            r = solve(data, greedy=True)
            winner = r["ranked"][0]["sequence"] if r["status"] == "resolved" else None
            return r["status"], winner, r.get("local_tie")

        ties = 0
        for case in cases():
            expected = decision(case)
            ties += expected[2] is not None
            rev = [dict(slot=s["slot"][::-1]) if "slot" in s else s for s in case["instructions"]]
            for swapped in (dict(links=case["links"][::-1]), dict(instructions=rev),
                            dict(links=case["links"][::-1], instructions=rev)):
                self.assertEqual(decision(dict(case, **swapped)), expected)
        self.assertEqual(ties, 36)

    def test_full_search(self):
        coverage = Counter()
        for index, case in enumerate(cases()):
            with self.subTest(case=index, heading=case["heading"], goal=case["goal"]):
                walks = enumerate_walks(case)
                scores = {seq: max(w[0] for w in ws) for seq, ws in walks.items()}
                best = max(scores.values(), default=None)
                winners = [seq for seq in scores if scores[seq] == best]
                status = "unsupported"
                if winners:
                    status = "ambiguous" if len(winners) > 1 else "resolved"
                coverage[status] += 1
                coverage["single answer"] += len(scores) == 1
                coverage["many walks one answer"] += len(scores) == 1 and len(next(iter(walks.values()))) > 1
                coverage["unique winner with rivals"] += len(scores) > 1 and len(winners) == 1
                coverage["multiple scores for one answer"] += any(
                    len({w[0] for w in ws}) > 1 for ws in walks.values())
                for action in ("up", "down"):
                    coverage[action] += any(action in seq for seq in scores)

                result = solve(case)
                self.assertEqual(result["status"], status)
                rows = result["ranked"]
                self.assertCountEqual([tuple(r["sequence"]) for r in rows], list(scores))
                self.assertEqual([r["score"] for r in rows],
                                 sorted(map(float, scores.values()), reverse=True))
                for row in rows:
                    seq = tuple(row["sequence"])
                    self.assertEqual(row["score"], float(scores[seq]))
                    witness = (scores[seq], tuple(row["path"]), VECTORS[row["heading"]])
                    self.assertIn(witness, walks[seq])
        # Keep the distribution reported in the research notes reproducible.
        self.assertEqual([coverage[k] for k in ("resolved", "ambiguous", "unsupported")],
                         [112, 107, 141])
        self.assertEqual(coverage["single answer"], 78)
        self.assertEqual(coverage["many walks one answer"], 36)
        self.assertEqual(coverage["unique winner with rivals"], 34)
        for feature in ("up", "down", "multiple scores for one answer"):
            self.assertGreater(coverage[feature], 0, feature)


if __name__ == "__main__":
    unittest.main()
