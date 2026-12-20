"""Associate simulated gate detections using the WildGS-SLAM pose text format.

The input includes intrinsics, tracked image points, independently observed
passage states and candidate landmarks registered in the trajectory frame.
No SLAM, pixel classification or automatic registration is performed here.
"""
import argparse
import copy
import itertools
import json
import math
from pathlib import Path

from evidence import assess, frames
from route_solver import load, require


ROOT = Path(__file__).parent


def vector(values, size):
    out = tuple(map(float, values))
    require(len(out) == size and all(map(math.isfinite, out)), "Invalid camera geometry")
    return out


def poses_from_lines(lines):
    """Read frame index, camera centre and camera-to-world quaternion (xyzw)."""
    poses = {}
    for line in lines:
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        key, *values = line.split()
        i = int(key)
        require(i >= 0 and i not in poses, "Invalid or duplicate frame index")
        pose = vector(values, 7)
        norm = math.hypot(*pose[3:])
        require(abs(norm - 1) < 0.001, "Expected a unit quaternion")
        poses[i] = pose[:3], tuple(q / norm for q in pose[3:])
    return poses


def dot(a, b):
    return sum(x * y for x, y in zip(a, b))


def cross(a, b):
    x, y, z = a
    u, v, w = b
    return y*w - z*v, z*u - x*w, x*v - y*u


def rotate(q, v):
    axis, w = q[:3], q[3]
    t = cross(axis, v)
    return tuple(a + 2 * (w*b + c) for a, b, c in zip(v, t, cross(axis, t)))


def intersect(rays):
    """Least squares point nearest to 3D viewing rays, with a parallax check."""
    if not any(abs(dot(d, e)) < math.cos(math.radians(5)) and math.dist(c, b) > 1e-8
               for (c, d), (b, e) in itertools.combinations(rays, 2)):
        return None
    # The normal equations sum the perpendicular projectors I - d d^T.
    rows = [[0.] * 3 for _ in range(3)]
    rhs = [0.] * 3
    for centre, d in rays:
        for i in range(3):
            rhs[i] += centre[i] - d[i] * dot(d, centre)
            for j in range(3):
                rows[i][j] += (i == j) - d[i] * d[j]
    a, b, c = rows
    det = dot(a, cross(b, c))
    if abs(det) < 1e-10:
        return None
    return tuple(dot(rhs, n) / det for n in (cross(b, c), cross(c, a), cross(a, b)))


def associate(track, poses, intrinsics, anchors):
    """Localize the tracked point without seeing the open/blocked observations."""
    if len(track) < 2:
        return dict(reason="too few views")
    if len({v["shot"] for v in track}) != 1:
        return dict(reason="camera cut")
    fx, fy, cx, cy = vector(intrinsics, 4)
    require(fx > 0 and fy > 0, "Invalid focal length")
    observations, rays = [], []
    for view in track:
        if view["frame"] not in poses:
            return dict(reason="missing pose")
        centre, q = poses[view["frame"]]
        u, v = vector(view["pixel"], 2)
        d = rotate(q, ((u-cx)/fx, (v-cy)/fy, 1))
        n = math.hypot(*d)
        rays.append((centre, tuple(t/n for t in d)))
        observations.append((centre, q, (u, v)))

    xyz = intersect(rays)
    if xyz is None:
        return dict(reason="low parallax")

    def error(point):
        peak = 0.
        for centre, q, pixel in observations:
            delta = tuple(t-c for t, c in zip(point, centre))
            x, y, z = rotate((-q[0], -q[1], -q[2], q[3]), delta)
            if z <= 0:
                return math.inf
            peak = max(peak, math.dist(pixel, (cx + fx*x/z, cy + fy*y/z)))
        return peak

    residual = error(xyz)
    if not residual <= 3:
        return dict(reason="inconsistent views")
    matches = [pair for pair, point in anchors.items()
               if math.dist(xyz, point) <= .35 and error(point) <= 8]
    trace = dict(xyz=[round(n, 5) for n in xyz], max_error_px=round(residual, 4))
    if len(matches) != 1:
        return dict(trace, reason="ambiguous match" if matches else "no match")
    return dict(trace, link=matches[0])


def evaluate(station, data, poses, hide=()):
    """Rebuild the two gate links from surviving views before searching the route."""
    case = copy.deepcopy(station)
    links = {(e["from"], e["to"]): e for e in case["links"]
             if "gate" in case["nodes"][e["from"]].get("aliases", [])
             and "platform" in case["nodes"][e["to"]].get("aliases", [])}
    targets = data["targets"]
    anchors = {(a["from"], a["to"]): vector(a["xyz"], 3) for a in targets}
    require(links and anchors.keys() == links.keys() and len(anchors) == len(targets),
            "Supply one registered marker per candidate gate link")
    for e in links.values():
        e.update(open=[], blocked=[])  # remove the previous fixture's gate observations
    mask = frames(list(hide))
    ids = frames([v["frame"] for track in data["tracks"] for v in track])
    fixed = {i for edge in case["links"] for i in edge["open"] + edge["blocked"]}
    require(ids.isdisjoint(fixed), "Gate view IDs overlap the fixed station observations")
    require(mask <= ids, "Unknown camera frame")
    trace = []
    for track in data["tracks"]:
        require(len(track) == len({v["frame"] for v in track}), "Repeated frame within a track")
        views = [v for v in track if v["frame"] not in mask]
        points = [{k: v[k] for k in ("shot", "frame", "pixel")} for v in views]
        row = associate(points, poses, data["intrinsics"], anchors)
        trace.append(dict(row, frames=[v["frame"] for v in views]))
        if "link" in row:
            for v in views:
                if "state" in v:
                    require(v["state"] in ("open", "blocked"), "Invalid passage state")
                    links[row["link"]][v["state"]].append(v["frame"])
    result = assess(case)
    return dict(tracks=trace, status=result["status"], turns=result["sequence"],
                prediction=result["prediction"], poses=result["poses"],
                exclusions=result["exclusions"], uncertain=result["uncertain"])


def simulation(tour):
    """Four input controls. Track 1 is always blocked and track 2 always open."""
    data = load(ROOT / "gate_tracks.json")
    poses = poses_from_lines((ROOT / "simulated_poses.txt").read_text().splitlines())
    if tour == "B":
        for i in (100, 101, 102):
            poses[i], poses[i+3] = poses[i+3], poses[i]
    elif tour in ("C", "D"):
        # A shared camera path removes the shortcut of using just camera
        # location. Only the image points differ between these two tours.
        columns = [[427, 480, 533], [107, 160, 213]]
        if tour == "D":
            columns.reverse()
        for track, pixels in zip(data["tracks"], columns):
            for view, x, u in zip(track, [1, 0, -1], pixels):
                poses[view["frame"]] = (x, 0, 1), (0, 0, 0, 1)
                view["pixel"] = [u, 153]
    else:
        require(tour == "A", "Unknown simulation")
    return data, poses


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--poses", type=Path)
    parser.add_argument("--tracks", type=Path)
    parser.add_argument("--hide", nargs="+", type=int, default=[])
    parser.add_argument("--tour", choices=list("ABCD"), help="Synthetic pose and image controls")
    args = parser.parse_args()
    try:
        if args.poses or args.tracks:
            require(args.poses and args.tracks and not args.tour,
                    "Supply both --poses and --tracks, or select a built-in --tour")
            poses = poses_from_lines(args.poses.read_text(encoding="utf-8").splitlines())
            data = load(args.tracks)
        else:
            data, poses = simulation(args.tour or "A")
        result = evaluate(load(ROOT / "observations.json"), data, poses, args.hide)
        print(json.dumps(result, indent=2))
    except (OSError, KeyError, ValueError, TypeError) as err:
        parser.error(str(err))


if __name__ == "__main__":
    main()
