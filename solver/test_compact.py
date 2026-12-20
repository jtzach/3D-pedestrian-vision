"""Check later evidence, coordinate transformations and lost observations."""
import unittest
from pathlib import Path

from compact import diagnose
from route_solver import load, solve
from test_exhaustive import cases, enumerate_walks
from test_route_solver import both_branches


ROOT = Path(__file__).parent


def prefix_support(case, length):
    """Slow reference: truncate the instruction, accept every final position."""
    if length > len(case["instructions"]):
        return set(enumerate_walks(case))
    nodes = {name: dict(node, aliases=node["aliases"] + ["*"])
             for name, node in case["nodes"].items()}
    prefix = dict(case, nodes=nodes, goal="*", instructions=case["instructions"][:length])
    return set(enumerate_walks(prefix))


class CompactTest(unittest.TestCase):
    def test_compare_every_prefix_to_independent_reference(self):
        for i, case in enumerate(cases()):
            with self.subTest(case=i):
                result = diagnose(case)
                full = solve(case)
                self.assertEqual(full["status"], result["status"])
                self.assertEqual(result["top_sequence"],
                                 full["forced_choice"] if full["status"] == "resolved" else None)
                ranked = full["ranked"]
                self.assertEqual(result["top_score"], ranked[0]["score"] if ranked else None)
                end = len(case["instructions"]) + 1
                observed = {k: prefix_support(case, k) for k in range(1, end + 1)}
                possible = len(observed[end])
                self.assertEqual(result["support"],
                                 "none" if not possible else "unique" if possible == 1 else "multiple")
                steps = [k for k, s in enumerate(case["instructions"], 1) if "slot" in s]
                self.assertEqual([x["step"] for x in result["blanks"]], steps)
                for j, blank in enumerate(result["blanks"]):
                    live = {seq[j] for seq in observed[end]}
                    self.assertCountEqual(blank["possible"], live)
                    first = None
                    if len(live) == 1:
                        first = next(k for k in range(steps[j], end + 1)
                                     if {seq[j] for seq in observed[k]} == live)
                    self.assertEqual(blank["fixed_at"], first)

    def test_rotated_and_reflected_stations(self):
        for case_file, expected in (("example.json", ["L", "R"]), ("lower.json", ["R", "L"])):
            for rotation, heading in enumerate("ENWS"):
                for mirror in (False, True):
                    case = load(ROOT / case_file)
                    case["heading"] = heading
                    for node in case["nodes"].values():
                        x, y = node["x"], node["y"] * (-1 if mirror else 1)
                        for _ in range(rotation):
                            x, y = -y, x
                        node.update(x=x+11, y=y-37)
                    seq = expected[::-1] if mirror else expected
                    r = diagnose(case)
                    self.assertEqual(r["top_sequence"], seq)
                    self.assertEqual(solve(case)["forced_choice"], seq)
                    self.assertEqual([b["fixed_at"] for b in r["blanks"]], [6, 6])
                    self.assertEqual(solve(case, greedy=True)["status"],
                                     "resolved" if case_file == "lower.json" else "unsupported")

    def test_preference_does_not_prove_a_turn(self):
        case = both_branches()
        r = diagnose(case)
        self.assertEqual(r["top_sequence"], ["R", "L"])
        self.assertEqual(r["support"], "multiple")
        self.assertEqual([b["fixed_at"] for b in r["blanks"]], [None, None])
        case["goal"] = "Target"
        r = diagnose(case)
        self.assertEqual([b["fixed_at"] for b in r["blanks"]], [7, 7])

    def test_missing_evidence_can_create_false_certainty(self):
        case = both_branches()
        del case["links"][-1]
        r = diagnose(case)
        self.assertEqual(r["support"], "unique")
        self.assertEqual(r["top_sequence"], ["L", "R"])
        # Removing the other observation leaves no complete walk. No early
        # prefix can rescue the claim that a particular turn was forced.
        del case["links"][-1]
        r = diagnose(case)
        self.assertEqual(r["support"], "none")
        self.assertTrue(all(b["possible"] == [] and b["fixed_at"] is None for b in r["blanks"]))

    def test_many_walks_with_one_answer(self):
        case = both_branches()
        case.update(goal="gate", instructions=case["instructions"][:5])
        case["nodes"]["EastS"].update(x=6, y=3)
        case["links"] = [e for e in case["links"] if e["from"] in ("Door 1", "Hub", "North")]
        case["links"].append({"from": "North", "to": "EastS", "confidence": 1})
        r = diagnose(case)
        self.assertEqual((r["support"], r["top_sequence"]), ("unique", ["L", "R"]))

    def test_long_ambiguous_route(self):
        # 2**64 answers return to the same landmark. A full enumeration would
        # be intractable. Ties must survive coalescing of equal poses.
        case = load(ROOT / "example.json")
        case.update(goal=case["start"], instructions=[{"slot": ["L", "R"]}] * 64)
        r = diagnose(case)
        self.assertEqual((r["support"], r["status"]), ("multiple", "ambiguous"))
        self.assertIsNone(r["top_sequence"])
        self.assertEqual(len(r["blanks"]), 64)


if __name__ == "__main__":
    unittest.main()
