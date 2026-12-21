"""Run with python -B -m unittest discover -s study from the repository root."""
import json
import os
from pathlib import Path
import unittest

if __package__:
    from . import verify as v
else:
    import verify as v


class SameScanTests(unittest.TestCase):
    def test_two_true_facts_can_have_no_common_scan(self):
        rows = [(1, 1), (9, 9)]
        self.assertEqual(v.coobserved(rows, (1, 9)), "no")
        self.assertEqual(v.coobserved(rows, (1, 1)), "yes")
        self.assertEqual(v.coobserved(rows, (9, 9)), "yes")

    def test_object_order_makes_no_difference(self):
        self.assertEqual(v.coobserved([(9, 1)], (1, 9)), "yes")

    def test_incomplete_compatible_scan(self):
        rows = [(1, 1), (9, None)]
        self.assertEqual(v.coobserved(rows, (1, 9)), "unknown")
        self.assertEqual(v.coobserved(rows, (9, 9)), "unknown")
        self.assertEqual(v.coobserved(rows, (1, 1)), "yes")

    def test_incomplete_but_incompatible_scan(self):
        self.assertEqual(v.coobserved([(1, None)], (9, 9)), "no")

    def test_complete_match_overrides_uncertainty(self):
        self.assertEqual(v.coobserved([(None, 1), (9, 1)], (1, 9)), "yes")

    def test_retrieval_uses_positive_edges_only(self):
        room = {"reference": "a", "scans": [{"reference": s} for s in ("b", "c")]}
        labels = {"a": {23: "cushion"}, "b": {23: "cushion"}, "c": {}}
        plant = (13, "standing on", 19)
        cushion = (23, "leaning against", 21)
        edges = {"a": {plant, cushion, (23, "lying on", 22)},
                 "b": {cushion}, "c": {plant}}
        data = v.plant_query(room, labels, edges)
        self.assertEqual(data["both_recorded"], ["a"])
        self.assertEqual(data["cushion_23_unannotated"], ["c"])


class ScreeningTests(unittest.TestCase):
    def setUp(self):
        self.a = {1: "floor", 7: "cushion", 8: "cushion", 9: "chair"}
        self.b = self.a.copy()
        self.first = {(7, "lying on", 1), (8, "lying on", 1)}
        self.second = {(7, "lying on", 9), (8, "lying on", 9)}

    def changed(self, exclude=None):
        return v.changes(self.a, self.b, v.unique_support(self.first),
                         v.unique_support(self.second), exclude or set())

    def test_one_predicate_and_target(self):
        self.first.add((8, "leaning against", 9))
        self.first.add((7, "close by", 9))
        self.assertEqual(self.changed(), [7])
        self.first.add((7, "supported by", 1))
        self.assertEqual(self.changed(), [])

    def test_ambiguity_of_subject_or_target(self):
        self.assertEqual(self.changed({8}), [7])
        self.assertEqual(self.changed({9}), [])
        group = [[{"instance_source": 7, "instance_target": 8}]]
        self.assertEqual(v.ambiguous_ids({"ambiguity": group}), {7, 8})

    def test_target_missing_in_other_scan(self):
        del self.b[1]
        self.assertEqual(self.changed(), [])

    def test_changed_label_or_identical_target_class(self):
        self.b[7] = "blanket"
        self.assertEqual(self.changed(), [8])
        self.a[9] = self.b[9] = "floor"
        self.assertEqual(self.changed(), [])

    def test_all_unordered_pairs_including_two_rescans(self):
        room = {"reference": "a", "scans": [{"reference": "b"}, {"reference": "c"}]}
        labels = {"a": self.a, "b": self.b, "c": self.a}
        rows = {"a": self.first, "b": self.second, "c": self.first}
        stats, candidates = v.screen({"a": room}, labels, rows)
        self.assertEqual(stats["unordered_pairs"], 3)
        self.assertEqual(stats["at_least_2_changed"], {"pairs": 2, "environments": 1})
        self.assertEqual([x["scans"] for x in candidates], [["a", "b"], ["b", "c"]])


@unittest.skipUnless(os.environ.get("ANNOTATIONS_DIR"), "Set ANNOTATIONS_DIR for data check")
class ReleaseTest(unittest.TestCase):
    def test_reproduce_release_and_example_membership(self):
        data = Path(os.environ["ANNOTATIONS_DIR"])
        result, candidates = v.verify(data / "3DSSG.zip", data / "3RScan.json")
        saved = Path(__file__).with_name("results.json").read_text(encoding="utf-8")
        self.assertEqual(result, json.loads(saved))
        self.assertIn({"environment": v.CUSHIONS[0], "scans": list(v.CUSHIONS),
                       "objects": [7, 8]}, candidates)


if __name__ == "__main__":
    unittest.main()
