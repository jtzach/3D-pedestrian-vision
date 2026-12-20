"""Small synthetic regressions. Run python -m unittest -v in this directory."""
import itertools
import json
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

from route_solver import ACTIONS, load, pairs, solve


ROOT = Path(__file__).parent


def both_branches():
    a = load(ROOT / "example.json")
    b = load(ROOT / "lower.json")
    a["nodes"]["TargetS"] = b["nodes"]["TargetS"]
    a["links"].append(b["links"][-1])
    return a


class RouteTest(unittest.TestCase):
    def setUp(self):
        self.case = load(ROOT / "example.json")

    def test_json_precision(self):
        with TemporaryDirectory() as folder:
            p = Path(folder) / "decimals.json"
            p.write_text("[0.65000000000000001,0.65]", encoding="utf-8")
            first, second = load(p)
        case = both_branches()
        case["links"][1]["confidence"] = first
        case["links"][2]["confidence"] = second
        self.assertEqual(solve(case)["status"], "resolved")
        self.assertEqual(solve(case)["forced_choice"], ["L", "R"])

    def test_future_instruction_reverses_local_ranking(self):
        result = solve(self.case)
        self.assertEqual(result["status"], "resolved")
        self.assertEqual(result["ranked"], [dict(sequence=["L", "R"], score=.65, heading="E",
                         path=["Door 1", "Hub", "North", "EastN", "Target"])])
        blocked = next(r for r in result["eliminated"] if r["prefix"] == ["R", "L"])
        self.assertEqual((blocked["step"], blocked["states"]), (6, ["EastS/E"]))
        greedy = solve(self.case, greedy=True)
        self.assertEqual(greedy["status"], "unsupported")
        self.assertEqual(greedy["forced_choice"], ["R", "L"])
        self.assertEqual(greedy["ranked"], [])

    def test_platform_switch(self):
        other = load(ROOT / "lower.json")
        self.assertEqual(other["instructions"], self.case["instructions"])
        ans = solve(other)["ranked"][0]
        self.assertEqual((ans["sequence"], ans["score"], ans["path"][-1]),
                         (["R", "L"], .95, "TargetS"))

    def test_terminal_tied_paths_with_one_answer_are_accepted(self):
        case = self.case
        case.update(goal="bench", instructions=case["instructions"][:3])
        case["links"][2]["confidence"] = 0
        case["nodes"]["Twin"] = dict(x=3, y=5, floor=0, aliases=["bench"])
        case["links"].append(dict(case["links"][1], to="Twin"))
        for greedy in (False, True):
            answer = solve(case, greedy=greedy)
            self.assertEqual(answer["status"], "resolved")
            self.assertEqual(answer["ranked"][0]["sequence"], ["L"])

    def test_all_25_fixed_action_pairs_match_branching_search(self):
        case = both_branches()
        answer = solve(case)["ranked"]
        self.assertEqual([x["score"] for x in answer], [.95, .65])
        valid = []
        for a, b in itertools.product(ACTIONS, repeat=2):
            for index, action in [(1, a), (3, b)]:
                case["instructions"][index] = {"turn" if len(action) == 1 else "stairs": action}
            if solve(case)["status"] == "resolved":
                valid.append([a, b])
        self.assertCountEqual([row["sequence"] for row in answer], valid)

    def test_ambiguity_uses_exact_products(self):
        case = both_branches()
        for link, confidence in zip(case["links"], [1, .7, .1, .1, .7, 1, 1]):
            link["confidence"] = confidence
        result = solve(case)
        self.assertEqual(result["status"], "ambiguous")
        self.assertEqual(len(result["ranked"]), 2)
        self.assertEqual(result["forced_choice"], ["L", "R"])

    def test_goal_restricts_last_named_landmark(self):
        case = both_branches()
        case["goal"] = "Target"
        result = solve(case)
        self.assertEqual(result["ranked"][0]["sequence"], ["L", "R"])
        self.assertEqual(result["eliminated"][-1]["step"], 7)

    def test_aliased_sofas_on_same_heading(self):
        # Two candidate boxes to the east. Only the second has a doorway to its left.
        case = dict(source="human", start="A", heading="E", goal="D",
                    nodes={"A": dict(x=0, y=0, floor=0),
                           "B": dict(x=1, y=0, floor=0, aliases=["sofa"]),
                           "C": dict(x=2, y=0, floor=0, aliases=["sofa"]),
                           "D": dict(x=2, y=1, floor=0, aliases=["doorway"])},
                    links=[{"from": "A", "to": "B", "confidence": .9},
                           {"from": "A", "to": "C", "confidence": .6},
                           {"from": "C", "to": "D", "confidence": 1}],
                    instructions=[{"move": "sofa"}, {"slot": ["L", "R"]}, {"move": "doorway"}])
        result = solve(case)
        self.assertEqual(result["source"], "human")
        self.assertEqual(result["ranked"][0]["path"], ["A", "C", "D"])
        self.assertEqual(result["forced_choice"], ["L"])
        self.assertEqual(solve(case, greedy=True)["status"], "unsupported")

    def test_same_heading_different_sequences_survive(self):
        case = self.case
        case.update(goal="Hub", instructions=[{"move": "clock"}, {"slot": ["L", "R"]},
                                              {"slot": ["L", "R"]}, {"turn": "U"}])
        answer = solve(case)
        self.assertEqual(len(answer["ranked"]), 4)
        self.assertEqual([r["sequence"] for r in answer["ranked"] if r["heading"] == "E"],
                         [["L", "L"], ["R", "R"]])

    def test_stair_orientation_and_floor(self):
        case = self.case
        case["nodes"]["Hub"]["floor"] = 1
        case["links"] = [{"from": "Door 1", "to": "Hub", "confidence": .9,
                          "entry": "E", "exit": "S"},
                         {"from": "Hub", "to": "Door 1", "confidence": .8, "entry": "S"}]
        case.update(goal="Door 1", instructions=[{"slot": list(ACTIONS)}, {"slot": ["up", "down"]}])
        self.assertEqual(solve(case)["ranked"], [dict(sequence=["up", "down"], score=.72,
                         heading="S", path=["Door 1", "Hub", "Door 1"])])
        case["heading"] = "N"
        self.assertEqual(solve(case)["status"], "unsupported")

    def test_disconnected_graph_forced_guess_only(self):
        case = self.case
        case["source"] = "model"
        case["links"].clear()
        answer = solve(case)
        self.assertEqual(answer["source"], "model")
        self.assertEqual(answer["status"], "unsupported")
        self.assertEqual(answer["forced_choice"], ["L", "L"])
        self.assertFalse(answer["ranked"])
        self.assertEqual(answer["eliminated"][0]["step"], 1)

    def test_no_invented_reverse_or_zero_weight_link(self):
        self.case["links"][-1]["confidence"] = 0
        self.case["links"].append({"from": "Target", "to": "EastN", "confidence": 1})
        self.assertEqual(solve(self.case)["status"], "unsupported")

    def test_malformed_input(self):
        with self.assertRaises(ValueError):
            json.loads('{"A":1,"A":2}', object_pairs_hook=pairs)
        for key, value in [("heading", "Q"), ("instructions", [{"slot": []}]),
                           ("links", [{"from": "Hub", "to": "EastN", "confidence": 1}]),
                           ("links", [{"from": "Hub", "to": "North", "confidence": 1.1}])]:
            with self.subTest(key=key), self.assertRaises(ValueError):
                solve({**self.case, key: value})


if __name__ == "__main__":
    unittest.main()
