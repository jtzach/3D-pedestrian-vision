"""Evidence checks. These are synthetic data, not benchmark answers."""
import copy
import itertools
from pathlib import Path
import unittest

from evidence import assess, audit
from paired import paired
from route_solver import load


def station():
    return load(Path(__file__).with_name("observations.json"))


class EvidenceTest(unittest.TestCase):
    def test_station_and_one_frame_omissions(self):
        case = station()
        initial = copy.deepcopy(case)
        r = assess(case)
        self.assertEqual((r["status"], r["sequence"]), ("supported", ["L", "R"]))
        self.assertEqual(r["prediction"], dict(id=case["id"], answer=["C", "A"], fallback=False))
        self.assertEqual(r["exclusions"], [{"from": "EastS", "to": "Lower", "frames": [7]}])
        trace = r["poses"][0]["witness"]
        self.assertEqual([x["step"] for x in trace], [1, 3, 5, 6])
        self.assertEqual([x["frames"] for x in trace], [[1, 2], [8, 9], [10, 11], [12]])
        rows = audit(case)
        self.assertEqual(len(rows), 12)
        self.assertEqual([(x["frame"], x["status"]) for x in rows if x["sequence"] is None],
                         [(7, "ambiguous"), (12, "insufficient")])
        self.assertEqual(case, initial)

    def test_full_factorial_of_two_gate_observations(self):
        # Independent check of the rule on all nine open / blocked / unknown
        # combinations. Every pose needs a witness in the confirmed graph.
        for a, b in itertools.product("OB?", repeat=2):
            with self.subTest(upper=a, lower=b):
                case = station()
                for edge, label, frame in zip(case["links"][-2:], (a, b), (12, 7)):
                    edge.update(open=[frame] if label == "O" else [],
                                blocked=[frame] if label == "B" else [])
                result = assess(case)
                live = [s for gate, s in zip((a, b), ("LR", "RL")) if gate != "B"]
                expected = ("unsupported" if not live else "ambiguous" if len(live) > 1
                            else "insufficient" if "?" in (a, b) else "supported")
                self.assertEqual(result["status"], expected)
                self.assertEqual(result["sequence"], list(live[0]) if expected == "supported" else None)

    def test_every_visibility_mask_for_both_station_layouts(self):
        # Reference calculation uses the known physical paths. The two
        # search graphs use only the subset of link evidence left visible.
        for upper in (True, False):
            case = station()
            if not upper:
                case["links"][-2].update(open=[], blocked=[12])
                case["links"][-1].update(open=[7], blocked=[])
            closed = 7 if upper else 12
            crossings = (({1, 2}, {8, 9}, {10, 11}, {12}) if upper
                         else ({1, 2}, {3, 4}, {5, 6}, {7}))
            for bits in range(1 << 12):
                mask = {i + 1 for i in range(12) if bits >> i & 1}
                shown = [ids - mask for ids in crossings]
                expected = ("ambiguous" if closed in mask else
                            "supported" if all(shown) else "insufficient")
                result = assess(case, mask)
                self.assertEqual(result["status"], expected, (upper, mask))
                answer = ["L", "R"] if upper else ["R", "L"]
                self.assertEqual(result["sequence"], answer if expected == "supported" else None)
                if all(shown):
                    trace = result["poses"][0]["witness"]
                    self.assertEqual([set(t["frames"]) for t in trace], shown)

    def test_rare_rival_is_still_possible(self):
        case = station()
        case["links"][-1]["confidence"] = 0.001
        r = assess(case, [7])
        self.assertEqual(r["poses"][0]["preferred"], ["L", "R"])
        self.assertEqual(r["poses"][0]["possible"], "multiple")
        self.assertIsNone(r["prediction"]["answer"])

    def test_no_evidence_across_cut_and_conflicting_reports(self):
        case = station()
        self.assertEqual(assess(case, [7, 12])["status"], "ambiguous")
        case["links"][-1]["open"] = [15]
        r = assess(case)
        self.assertEqual(r["status"], "ambiguous")
        self.assertEqual(r["uncertain"][0]["reason"], "conflict")
        self.assertEqual(assess(case, [15])["status"], "supported")
        self.assertEqual(assess(case, [7])["status"], "ambiguous")

    def test_alternative_heading_with_no_witness(self):
        case = station()
        case["poses"].append({"start": "Door 1", "heading": "N"})
        self.assertEqual(assess(case)["status"], "insufficient")
        case["poses"].pop()
        case["poses"].append({"start": "Other", "heading": "N"})
        case["nodes"]["Other"] = dict(x=3, y=-1, floor=0)
        case["links"].append({"from": "Other", "to": "Hub", "open": [13],
                              "blocked": [], "confidence": 1})
        r = assess(case)
        # From Other one can turn around to the south but cannot continue
        # straight (straight is absent from the allowed actions at slot 1).
        self.assertEqual([p["possible"] for p in r["poses"]], ["unique", "none"])
        self.assertEqual(r["status"], "insufficient")
        case["poses"][-1]["heading"] = "W"
        case["nodes"]["Other"].update(x=5, y=0)
        r = assess(case)
        self.assertEqual([p["confirmed_sequence"] for p in r["poses"]], [["L", "R"], ["R", "R"]])
        self.assertEqual(r["status"], "ambiguous")
        self.assertIsNone(r["sequence"])

    def test_different_poses_same_answer_require_their_own_witnesses(self):
        case = station()
        case["poses"].append({"start": "Other", "heading": "E"})
        case["nodes"]["Other"] = dict(x=1, y=0, floor=0)
        case["links"].append({"from": "Other", "to": "Hub", "open": [13],
                              "blocked": [], "confidence": 1})
        self.assertEqual(assess(case)["status"], "supported")
        r = assess(case, [13])
        self.assertEqual(r["poses"][1]["possible"], "unique")
        self.assertEqual(r["status"], "insufficient")
        self.assertNotIn("witness", r["poses"][1])

    def test_stronger_optional_path_cannot_supply_a_witness(self):
        case = station()
        case["goal"] = "bench"
        case["instructions"] = case["instructions"][:3]
        case["nodes"]["Other"] = dict(x=3, y=4, floor=0, aliases=["bench"])
        case["links"].append({"from": "Hub", "to": "Other", "open": [],
                              "blocked": [], "confidence": 1})
        case["links"][2].update(open=[], blocked=[5])
        case["links"][1]["open"] = [8, 9, 9]
        r = assess(case, [8])
        self.assertEqual(r["sequence"], ["L"])
        self.assertEqual(r["poses"][0]["witness"][-1],
                         {"step": 3, "from": "Hub", "to": "North", "frames": [9]})

    def test_repeated_turns_stairs_item_permutation_and_direction(self):
        case = station()
        case["goal"] = "Landing"
        blank = case["instructions"][1]
        case["instructions"] = [blank, {"move": "A"}, blank, {"move": "B"},
                                blank, {"move": "C"}, blank, {"move": "Landing"}]
        for name, x, y, z in [("A", 0, 5, 0), ("B", -1, 5, 0), ("Top", -1, 5, 1),
                              ("C", -1, 6, 1), ("Landing", -1, 4, 1)]:
            case["nodes"][name] = dict(x=x, y=y, floor=z)
        for i, (src, dst) in enumerate(zip(("Door 1", "A", "B", "Top", "C"),
                                           ("A", "B", "Top", "C", "Landing")), 20):
            case["links"].append({"from": src, "to": dst, "confidence": 1,
                                  "open": [i], "blocked": []})
        stair = case["links"][-3]
        stair.update(entry="W", exit="N")
        r = assess(case)
        self.assertEqual(r["sequence"], ["L", "L", "up", "U"])
        self.assertEqual(r["prediction"]["answer"], ["C", "C", "B", "E"])
        self.assertEqual(r["poses"][0]["witness"][2]["frames"], [22])
        case["options"].update(C="up", B="L")
        self.assertEqual(assess(case)["prediction"]["answer"], ["B", "B", "C", "E"])
        stair.update({"from": "Top", "to": "B"})
        self.assertEqual(assess(case)["status"], "unsupported")

    def test_direct_fallback_joined_and_scored(self):
        case = station()
        qid = case["id"]
        direct = dict(id=qid, answer=["A", "C"])
        truth = [dict(id=qid, group="test", answer=["C", "A"])]
        for hidden, wins, fallbacks in [([], 1, 0), ([7], 0, 1), ([12], 0, 1)]:
            pred = assess(case, hidden, direct)["prediction"]
            stats = paired(truth, [direct], [pred])
            self.assertEqual((stats["wins"], stats["method_fallbacks"]), (wins, fallbacks))
            self.assertEqual(stats["questions"], 1)
        self.assertIsNone(assess(case, [7])["prediction"]["answer"])
        for row in (dict(id="other", answer=["C", "A"]), dict(id=qid, answer=["A"]),
                    dict(id=qid, answer=["X", "A"]), dict(id=qid, ground_truth=["A", "A"])):
            with self.assertRaises(ValueError):
                assess(case, [7], row)

    def test_matched_comparison_has_one_graph_and_one_fallback(self):
        case = station()
        direct = dict(id=case["id"], answer=["A", "A"])
        r = assess(case, direct=direct, compare=True)
        self.assertEqual(r["ranked_local"]["prediction"], dict(direct, fallback=True))
        self.assertEqual(r["ranked_full"]["prediction"], r["prediction"])
        self.assertEqual(r["ranked_full"]["sequence"], ["L", "R"])
        # Without the view of a closed gate both ranked strategies prefer
        # the southern bench, while the conservative policy uses the fallback.
        r = assess(case, [7], direct, compare=True)
        for key in ("ranked_full", "ranked_local"):
            self.assertEqual(r[key]["prediction"],
                             dict(id=case["id"], answer=["A", "C"], fallback=False))
        self.assertEqual(r["prediction"], dict(direct, fallback=True))

    def test_early_tie_is_independent_of_option_and_link_order(self):
        for reverse_options, reverse_links in itertools.product((False, True), repeat=2):
            case = station()
            direct = dict(id=case["id"], answer=["C", "C"])
            for edge in case["links"]:
                edge["confidence"] = 1
            if reverse_options:
                for step in case["instructions"]:
                    if "slot" in step:
                        step["slot"].reverse()
            if reverse_links:
                case["links"].reverse()
            for hide in ([], [7]):
                r = assess(case, hide, direct, compare=True)
                local = r["ranked_local"]
                self.assertEqual(local["poses"][0]["local_tie"], dict(step=3, states=2))
                self.assertEqual(local["prediction"], dict(direct, fallback=True))
                self.assertIsNone(local["sequence"])
                self.assertEqual(r["ranked_full"]["sequence"], None if hide else ["L", "R"])
                self.assertEqual(r["ranked_full"]["prediction"]["fallback"], bool(hide))

    def test_ranked_controls_require_agreement_across_poses(self):
        case = station()
        case["nodes"]["Other"] = dict(x=5, y=0, floor=0)
        case["poses"].append({"start": "Other", "heading": "W"})
        case["links"].append({"from": "Other", "to": "Hub", "open": [13],
                              "blocked": [], "confidence": 1})
        direct = dict(id=case["id"], answer=None)
        r = assess(case, [7], direct, compare=True)
        for key in ("ranked_full", "ranked_local"):
            self.assertEqual([x["sequence"] for x in r[key]["poses"]], [["R", "L"], ["L", "L"]])
            self.assertEqual(r[key]["prediction"], dict(direct, fallback=True))

    def test_reject_invalid_observations_before_search(self):
        for mutate in (lambda c: c.update(poses=[]),
                       lambda c: c.update(ground_truth=["C", "A"]),
                       lambda c: c["options"].pop("A"),
                       lambda c: c["options"].update(A="L"),
                       lambda c: c["links"][0].update(open=[True]),
                       lambda c: c["links"][-1].update(confidence=0),
                       lambda c: c["links"].append(c["links"][-1].copy())):
            case = station()
            mutate(case)
            with self.assertRaises(ValueError):
                assess(case)
        with self.assertRaises(ValueError):
            assess(station(), [999])


if __name__ == "__main__":
    unittest.main()
