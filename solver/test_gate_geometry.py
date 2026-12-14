"""End-to-end pose, projection, passage-state and action checks on synthetic views."""
import copy
from itertools import product
from math import cos, radians, sin, sqrt
from pathlib import Path
import unittest

from gate_geometry import evaluate, poses_from_lines, simulation
from route_solver import load


ROOT = Path(__file__).parent


class GeometryTest(unittest.TestCase):
    def setUp(self):
        self.station = load(ROOT / "observations.json")
        self.data = load(ROOT / "gate_tracks.json")
        self.poses = poses_from_lines((ROOT / "simulated_poses.txt").read_text().splitlines())

    def result(self, hide=()):
        return evaluate(self.station, self.data, self.poses, hide)

    def test_only_poses_differ(self):
        first = self.result()
        original = copy.deepcopy(self.data)
        self.assertEqual([r["xyz"] for r in first["tracks"]], [[3, -.5, 7], [-3, -.5, 7]])
        self.assertEqual(first["prediction"]["answer"], ["C", "A"])
        for i in [100, 101, 102]:
            self.poses[i], self.poses[i+3] = self.poses[i+3], self.poses[i]
        second = self.result()
        self.assertEqual(second["prediction"]["answer"], ["A", "C"])
        self.assertEqual(self.data, original)
        self.assertEqual(second["poses"][0]["witness"][-1]["frames"], [104])
        self.assertEqual(second["exclusions"][0]["frames"], [101])

    def test_clear_old_labels_and_vary_both_gates(self):
        for a, b in product(["open", "blocked"], repeat=2):
            self.data["tracks"][0][1]["state"] = a
            self.data["tracks"][1][1]["state"] = b
            r = self.result()
            expected = {("open", "open"): ("ambiguous", None),
                        ("blocked", "blocked"): ("unsupported", None),
                        ("open", "blocked"): ("supported", ["R", "L"]),
                        ("blocked", "open"): ("supported", ["L", "R"])}
            self.assertEqual((r["status"], r["turns"]), expected[a, b])
        self.data["tracks"] = []
        self.assertEqual(self.result()["status"], "ambiguous")
        self.assertEqual(self.station, load(ROOT / "observations.json"))

    def test_paired_controls_need_both_image_points_and_camera_poses(self):
        controls = [simulation(name) for name in "ABCD"]
        (a, pa), (b, pb), (c, pc), (d, pd) = controls
        self.assertEqual(a, b)
        self.assertNotEqual(pa, pb)
        self.assertEqual(pc, pd)
        self.assertNotEqual(c, d)
        for i in (100, 101, 102):
            self.assertEqual(pc[i], pc[i+3])
        for (tracks, poses), letters in zip(controls, ("CA", "AC", "CA", "AC")):
            self.assertEqual([t[1]["state"] for t in tracks["tracks"]], ["blocked", "open"])
            r = evaluate(self.station, tracks, poses)
            self.assertEqual(r["prediction"]["answer"], list(letters))

    def test_localization_never_supplies_a_passage_state(self):
        self.assertEqual(self.result([101])["status"], "ambiguous")
        self.assertEqual(self.result([104])["status"], "insufficient")
        r = self.result([101, 104])
        self.assertEqual([t["max_error_px"] for t in r["tracks"]], [0, 0])
        self.assertIsNone(r["turns"])
        self.assertEqual(len(r["uncertain"]), 2)

    def test_every_visibility_subset_recomputes_joint_localization(self):
        for n in range(64):
            mask = [i+100 for i in range(6) if n >> i & 1]
            # One middle frame gives the state, one neighbour gives a baseline.
            lower = 101 not in mask and (100 not in mask or 102 not in mask)
            upper = 104 not in mask and (103 not in mask or 105 not in mask)
            expected = "ambiguous" if not lower else "supported" if upper else "insufficient"
            r = self.result(mask)
            self.assertEqual(r["status"], expected, mask)
            for t in r["tracks"]:
                self.assertTrue(set(mask).isdisjoint(t["frames"]))

    def test_unrelated_ids_and_order(self):
        self.station["links"].reverse()
        self.data["targets"].reverse()
        self.data["tracks"].reverse()
        for track in self.data["tracks"]:
            track.reverse()
            for v in track:
                old = v["frame"]
                v["frame"] = 817 - old
                self.poses[v["frame"]] = self.poses.pop(old)
        self.assertEqual(self.result()["turns"], ["L", "R"])

    def test_common_change_of_world_coordinates(self):
        # Rotate all poses and targets 90 degrees about Y, then translate.
        def transform(p):
            x, y, z = map(float, p)
            return (z + 11, y + 3, 5 - x)
        for t in self.data["targets"]:
            t["xyz"] = transform(t["xyz"])
        for i, (centre, _) in list(self.poses.items()):
            # Opposite quaternion signs must represent the same rotation.
            s = (1 if i % 2 else -1) / sqrt(2)
            self.poses[i] = transform(centre), (0, s, 0, s)
        r = self.result()
        self.assertEqual(r["turns"], ["L", "R"])
        self.assertEqual(r["tracks"][0]["xyz"], [18, 2.5, 2])

    def test_camera_roll_and_pixel_noise(self):
        # Roll camera 90 degrees about its optical axis. Keep the world fixed.
        for track in self.data["tracks"]:
            for v in track:
                i = v["frame"]
                self.poses[i] = self.poses[i][0], (0, 0, 1/sqrt(2), 1/sqrt(2))
                u, y = v["pixel"]
                v["pixel"] = [320 + (y-180), 180 - (u-320) + (i % 3 - 1)]
        self.assertEqual(self.result()["turns"], ["L", "R"])

    def test_move_camera_while_keeping_scene_fixed(self):
        # Generate shifted camera positions and yaw with an independent
        # projection formula. No change to graph, signal states or traveller.
        self.data["intrinsics"] = [315, 295, 308, 170]
        for deg in range(-10, 11):
            yaw = radians(deg)
            for track, target_x in zip(self.data["tracks"], [3, -3]):
                for k, view in enumerate(track):
                    centre = (target_x+1.1-k, -.2+.1*k, 3.5-.25*k)
                    quat = (0, sin(yaw/2), 0, cos(yaw/2))
                    self.poses[view["frame"]] = centre, quat
                    dx, dy, dz = target_x-centre[0], -.5-centre[1], 7-centre[2]
                    depth = sin(yaw)*dx + cos(yaw)*dz
                    u = 308 + 315 * (cos(yaw)*dx - sin(yaw)*dz) / depth
                    view["pixel"] = [round(u), round(170 + 295*dy/depth)]
            self.assertEqual(self.result()["turns"], ["L", "R"], deg)

    def test_reject_weak_geometry(self):
        for issue in ("camera cut", "missing pose", "low parallax", "inconsistent views"):
            with self.subTest(issue=issue):
                data, poses = copy.deepcopy(self.data), self.poses.copy()
                a, b, c = data["tracks"][0]
                if issue == "camera cut":
                    a["shot"] = "elsewhere"
                if issue == "missing pose":
                    del poses[101]
                if issue == "low parallax":
                    a["pixel"], c["pixel"] = [319, 140], [321, 140]
                if issue == "inconsistent views":
                    b["pixel"] = [320, 212]
                result = evaluate(self.station, data, poses)
                self.assertEqual(result["tracks"][0]["reason"], issue)
                self.assertEqual(result["status"], "ambiguous")

    def test_behind_camera_and_repeated_viewpoint(self):
        # Invert both image axes around the principal point. The fitted
        # intersection is now behind every camera.
        for v in self.data["tracks"][0]:
            u, y = v["pixel"]
            v["pixel"] = [640-u, 360-y]
        self.assertEqual(self.result()["tracks"][0]["reason"], "inconsistent views")
        self.poses[102] = self.poses[100] = self.poses[101]
        self.assertEqual(self.result()["tracks"][0]["reason"], "low parallax")

    def test_ambiguous_marker_and_conflicting_state(self):
        self.data["targets"][0]["xyz"] = [3.01, -.5, 7]
        r = self.result()
        self.assertEqual([t["reason"] for t in r["tracks"]], ["ambiguous match", "no match"])
        self.assertIsNone(r["turns"])
        self.data["targets"][0]["xyz"] = [-3, -.5, 7]
        self.data["tracks"][0][0]["state"] = "open"
        self.assertEqual(self.result()["uncertain"][0]["reason"], "conflict")
        self.assertIsNone(self.result()["turns"])

    def test_invalid_export_and_incomplete_registration(self):
        row = "41 0 0 1 0 0 0 1"
        for lines in ([row, row], ["2 0 0 0 2 0 0 1"], ["2 nan 0 1 0 0 0 1"], [row[:-2]]):
            with self.assertRaises(ValueError):
                poses_from_lines(lines)
        self.data["targets"].pop()
        with self.assertRaises(ValueError):
            self.result()


if __name__ == "__main__":
    unittest.main()
