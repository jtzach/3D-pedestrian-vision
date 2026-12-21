"""Checks for the synthetic station and independent annotation screen."""
import copy
from importlib.util import module_from_spec, spec_from_file_location
from itertools import product
import os
from pathlib import Path
import unittest


def sibling(name):
    """Load this directory's script even if another module has the same name."""
    spec = spec_from_file_location("paths_" + name, Path(__file__).with_name(name + ".py"))
    module = module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


verify = sibling("verify")
scan_counts = sibling("scan_counts")


class StationTests(unittest.TestCase):
    def setUp(self):
        self.map = verify.load_station()
        self.cases = verify.examples(self.map)

    def evaluate(self, *values):
        return verify.solve(self.map, dict(zip(verify.GROUPS, values)))

    def test_map_geometry(self):
        xy = self.map["coordinates_m"]
        self.assertEqual(len(self.map["links"]), 5)
        for link in self.map["links"]:
            x, y = xy[link["from"]]
            u, v = xy[link["to"]]
            self.assertEqual((x - u) ** 2 + (y - v) ** 2, link["length_m"] ** 2)

    def test_original_visits(self):
        for label in "AB":
            case = self.cases["visit_" + label]
            self.assertEqual((case["status"], case["lower_m"], case["upper_m"]),
                             ("exact", 40, 40))
            self.assertEqual(case["confirmed_path"], ["E", "N", "R", "P"])
            self.assertEqual(case["evidence"]["bypass"]["frames"],
                             [label + n for n in ("03", "04", "05")])

    def test_pooling_confounds_visits(self):
        pool = self.cases["pooled_control"]
        self.assertEqual(pool["upper_m"], 24)
        self.assertEqual(pool["confirmed_path"], ["E", "M", "P"])
        self.assertEqual(pool["evidence"]["gate_1"]["frames"], ["A01"])
        self.assertEqual(pool["evidence"]["gate_2"]["frames"], ["B02"])

    def test_swap_only_gate_two(self):
        for label, other, cost in (("A", "B", 24), ("B", "A", 40)):
            case = self.cases["swap_gate_2_" + label]
            expected = dict(self.map["visits"][label])
            expected["gate_2"] = self.map["visits"][other]["gate_2"]
            self.assertEqual(case["evidence"], expected)
            self.assertEqual(case["upper_m"], cost)
            self.assertEqual(case["status"], "exact")
        self.assertEqual(verify.load_station(), self.map)

    def test_hidden_gate_with_confirmed_bypass(self):
        case = self.cases["hide_gate_1_B"]
        self.assertEqual(case["evidence"]["gate_1"], {"state": "unknown", "frames": []})
        self.assertEqual((case["status"], case["lower_m"], case["upper_m"]),
                         ("unknown", 24, 40))
        self.assertEqual(case["possible_path"], ["E", "M", "P"])
        self.assertEqual(case["confirmed_path"], ["E", "N", "R", "P"])

    def test_possible_only(self):
        for a, distance in (("blocked", 40), ("unknown", 24)):
            case = self.evaluate(a, "unknown", "unknown")
            self.assertEqual((case["status"], case["lower_m"]), ("unknown", distance))
            self.assertIsNone(case["upper_m"])
            self.assertEqual(case["confirmed_path"], [])

    def test_impossible(self):
        case = self.evaluate("unknown", "blocked", "blocked")
        self.assertEqual(case, {"status": "impossible", "lower_m": None, "upper_m": None,
                                "possible_path": [], "confirmed_path": []})

    def test_irrelevant_unknown(self):
        self.assertEqual(self.evaluate("open", "open", "unknown")["status"], "exact")
        self.assertEqual(self.evaluate("blocked", "unknown", "open")["status"], "exact")

    def test_invalid_inputs(self):
        for values in (("open",), ("blocked", "unknown", "maybe")):
            with self.assertRaises(ValueError):
                self.evaluate(*values)
        obs = copy.deepcopy(self.map["visits"]["A"])
        obs["gate_1"]["frames"] = []
        with self.assertRaises(ValueError):
            verify.assess(self.map, obs)
        self.map["links"][0]["length_m"] = -1
        with self.assertRaises(ValueError):
            self.evaluate("open", "open", "open")

    def test_all_completions(self):
        self.assertEqual(verify.audit(self.map), {"exact": 8, "impossible": 5, "unknown": 14})
        cases = [self.evaluate(*states) for states in product(verify.STATES, repeat=3)]
        self.assertEqual(sum(r["status"] == "unknown" and r["upper_m"] == 40
                             for r in cases), 3)


class AnnotationTests(unittest.TestCase):
    def test_explicit_door_labels(self):
        labels = [("door", ["open"]), ("door", ["closed"]), ("door", ["half open"]),
                  ("door", ["open", "closed"]), ("door", []), ("window", ["open"])]
        objects = [{"id": str(i), "label": label, "attributes": {"state": states}}
                   for i, (label, states) in enumerate(labels)]
        self.assertEqual(scan_counts.door_states(objects), {0: "open", 1: "closed"})

    def test_pairs_with_exclusions(self):
        rooms = [{"type": "test"}, {"type": "train", "reference": "a",
                  "scans": [{"reference": "b"}, {"reference": "c"}],
                  "ambiguity": [[{"instance_source": 1, "instance_target": 2}]]}]
        data = {"a": {1: "open", 2: "open", 3: "closed"},
                "b": {1: "closed", 2: "closed", 3: "closed", 4: "open"},
                "c": {3: "open", 4: "closed"}}
        counts, examples = scan_counts.count(rooms, data)
        self.assertEqual(counts["all"], {"pairs": 3, "environments": 1})
        self.assertEqual(counts["changed"]["pairs"], 2)
        self.assertEqual(counts["two_comparable"]["pairs"], 1)
        self.assertEqual(counts["opposite_changes"]["pairs"], 1)
        self.assertEqual(examples, [{"scan_A": "b", "scan_B": "c",
                                    "door_id_state_A_state_B": [(3, "closed", "open"),
                                                               (4, "open", "closed")]}])

    @unittest.skipUnless(os.environ.get("ANNOTATIONS_DIR"), "Set ANNOTATIONS_DIR for data check")
    def test_pinned_release(self):
        folder = Path(os.environ["ANNOTATIONS_DIR"])
        data = scan_counts.read_files(folder / "3DSSG.zip", folder / "3RScan.json")
        counts, examples = scan_counts.count(*data)
        expected = {"all": (1556, 385), "comparable": (394, 111), "changed": (96, 26),
                    "two_comparable": (84, 37), "two_changed": (3, 2),
                    "opposite_changes": (2, 1)}
        for key, (pairs, envs) in expected.items():
            self.assertEqual(counts[key], {"pairs": pairs, "environments": envs})
        self.assertEqual(len(examples), 2)
        for pair in examples:
            self.assertEqual(pair["door_id_state_A_state_B"],
                             [(9, "closed", "open"), (20, "open", "closed")])


if __name__ == "__main__":
    unittest.main()
