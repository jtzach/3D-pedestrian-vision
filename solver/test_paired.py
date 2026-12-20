import unittest
from paired import paired


def row(i, text, home="one"):
    return {"id": str(i), "group": home, "answer": list(text)}


class TestComparison(unittest.TestCase):
    def setUp(self):
        self.labels = [row(1, "AA"), row(2, "AB"), row(3, "CB"), row(4, "A")]

    def test_paired(self):
        a = self.labels[:3]
        b = self.labels[1:]
        b[-1] = dict(b[-1], fallback=True)
        r = paired(self.labels, a, b)
        self.assertEqual((r["both_correct"], r["wins"], r["losses"]), (2, 1, 1))
        self.assertEqual(r["method_percent"], 75)
        self.assertEqual(r["delta_points"], 0)
        self.assertEqual(r["method_fallbacks"], 1)
        self.assertEqual(r["first_mismatch"]["method"]["missing"], 1)
        self.assertIsNone(r["cluster_interval_95"])

    def test_length_repeats_and_order(self):
        b = [row(1, "A"), row(2, "BA"), row(3, "CA"), row(4, "AA")]
        r = paired(self.labels, self.labels, b)
        self.assertEqual(r["delta_points"], -100)
        self.assertEqual(r["first_mismatch"]["method"], {"length": 2, "1": 1, "2": 1})

    def test_missing_stays_in_denominator(self):
        b = [row(1, ""), dict(id="2", answer=None), row(4, "A")]
        r = paired(self.labels, [], b)
        self.assertEqual((r["questions"], r["both_incorrect"], r["method_percent"]), (4, 3, 25))

    def test_isolate_fallback_effects_without_filtering_questions(self):
        baseline = [row(1, "AA"), row(2, "AA"), row(3, "CB"), row(4, "C")]
        method = [row(1, "AA"), row(2, "AB"), row(3, "BA"), row(4, "D")]
        for i in (1, 3):
            baseline[i]["fallback"] = True
        for i in (2, 3):
            method[i]["fallback"] = True
        r = paired(self.labels, baseline, method)
        self.assertEqual((r["baseline_fallbacks"], r["method_fallbacks"]), (2, 2))
        self.assertEqual(r["shared_fallback_disagreements"], 1)
        cells = r["outcomes_by_fallback"]
        self.assertEqual(cells["neither"]["both_correct"], 1)
        self.assertEqual(cells["baseline_only"]["wins"], 1)
        self.assertEqual(cells["method_only"]["losses"], 1)
        self.assertEqual(cells["both"]["both_incorrect"], 1)
        self.assertEqual(sum(sum(row.values()) for row in cells.values()), r["questions"])
        baseline[3]["fallback"] = "false"
        with self.assertRaises(ValueError):
            paired(self.labels, baseline, method)

    def test_reject_duplicate_and_unmatched_ids(self):
        for bad in [self.labels*2, [row(5, "A")]]:
            with self.assertRaises(ValueError):
                paired(self.labels, [], bad)

    def test_invalid_gold_or_identifiers(self):
        for bad in [[], [row(1, "aa")], [row(1, "")], [row(1, "A", "")]]:
            with self.assertRaises(ValueError):
                paired(bad, [], [])

    def test_resample_complete_homes(self):
        gold = [row(i, "AB", str(i//2)) for i in range(24)]
        self.assertEqual(paired(gold, [], gold)["cluster_interval_95"], [100, 100])
        # Every group has one win and one loss. Per-item resampling would
        # produce spurious uncertainty for this matched case.
        r = paired(gold, gold[::2], gold[1::2])
        self.assertEqual(r["cluster_interval_95"], [0, 0])
        self.assertEqual(r["groups"], 12)


if __name__ == "__main__":
    unittest.main()
