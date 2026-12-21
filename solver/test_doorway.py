import json
import unittest

from doorway import HERE, heading, report, solve, wrap


class DoorwayTests(unittest.TestCase):
    def setUp(self):
        self.data = json.loads((HERE / "landmarks.json").read_text(encoding="utf-8-sig"))

    def test_primary(self):
        trace = solve(self.data)
        self.assertEqual(trace["remaining"], [9, 3, 1])
        self.assertEqual(trace["answer"], "AB")

    def test_second_annotation(self):
        other = json.loads((HERE / "replication.json").read_text(encoding="utf-8"))
        self.assertEqual(solve(other)["answer"], "AB")

    def test_ambiguity(self):
        cases = report(self.data)["cases"]
        self.assertEqual(cases["hideFirst"]["pairs"], ["AB", "BB", "CB"])
        self.assertIsNone(cases["hideFirst"]["answer"])
        self.assertEqual(cases["hideSecond"]["pairs"], ["AA", "AB", "AC"])
        self.assertEqual(len(cases["hideBoth"]["pairs"]), 9)
        self.assertEqual(cases["reverseSix"]["answer"], "BB")

    def test_missing_edge(self):
        self.assertIsNone(solve(dict(self.data, bedroom=None))["answer"])

    def test_mirror(self):
        mirrored = dict(self.data)
        for k in ("bedroom", "glass", "adjacent", "picture"):
            x, y, xx, yy = mirrored[k]
            mirrored[k] = [640-xx, yy, 640-x, y]
        self.assertEqual(solve(mirrored, given=-90)["answer"], "BA")

    def test_identity_and_wrap(self):
        self.assertEqual(heading([1, 25, 110, 25]), 0)
        self.assertEqual(wrap(-359), 1)
        self.assertEqual(wrap(357), -3)
        self.assertIsNone(solve(self.data, given=0)["answer"])

    def test_invalid_or_uncertain(self):
        for bad in ([2, 0, 2, 10], [0, 185, 90, 200], [0, 1, 2, float("nan")]):
            with self.assertRaises(ValueError):
                heading(bad)
        self.assertIsNone(solve(self.data, tolerance=0.1)["answer"])
