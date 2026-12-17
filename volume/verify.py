"""Recompute all feasible commands directly from the ReSpace validation split.

Run python -B verify.py path/to/ssr-val.parquet with PyArrow installed.
The output for each panel lists all commands in cm, in query order.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path

import pyarrow.parquet as pq

SHA256 = '38e99958698c2633199e041f68cba51b91f2db1255718ea894a6db8ee323fe40'

# Row, object, slide axis (0=x, 2=z), sign, longitudinal limits,
# target centre and width, optional protected centre and width. Units are cm.
PANELS = {
    'A': (777, 8, 2, 1, (-145, 180), (68, 60), (166, 60)),
    'B': (1176, 3, 2, -1, (-185, 185), (115, 70), (-82, 60)),
    'C': (1288, 5, 0, 1, (-130, 70), (-80, 70), (115, 60)),
    'D': (1237, 7, 2, 1, (-140, 140), (105, 60), (200, 50)),
    'E': (777, 8, 2, -1, (-145, 180), (117, 60), None),
    'F': (1288, 5, 0, -1, (-130, 70), (100, 60), (-90, 60)),
    'G': (1176, 3, 2, 1, (-185, 185), (-65, 70), (136, 60)),
    'H': (1237, 7, 2, -1, (-140, 140), (170, 60), None),
    'I': (777, 8, 2, 1, (-145, 180), (72, 56), None),
    'J': (1288, 5, 0, 1, (-130, 70), (-81, 70), (118, 60)),
    'K': (1237, 7, 2, 1, (-140, 140), (112, 58), None),
    'L': (1176, 3, 2, -1, (-185, 185), (112, 70), (-86, 60)),
    'M': (1288, 5, 0, 1, (-130, 70), (-81, 70), (117, 60)),
    'N': (777, 8, 2, 1, (-145, 180), (75, 56), None),
    'O': (1176, 3, 2, -1, (-185, 185), (113, 70), (-86, 60)),
    'P': (1237, 7, 2, 1, (-140, 140), (109, 58), None),
}


def solid(obj):
    """Convert the SSR bottom centre and size to three closed intervals in mm."""
    i, j, k, w = obj['rot']
    turns = 4 * math.atan2(j, w) / math.pi
    if abs(i) + abs(k) > 1e-5 or abs(turns - round(turns)) > 1e-4:
        raise ValueError('Expected an upright object aligned with the axes')
    x, y, z = (round(m * 1000) for m in obj['pos'])
    a, b, c = (round(m * 1000) for m in obj['size'])
    if round(turns) % 2:
        a, c = c, a
    if a % 2 or c % 2:
        raise ValueError('Box edge below mm precision')
    return ((x - a // 2, x + a // 2), (y, y + b), (z - c // 2, z + c // 2))


def intersects(a, b):
    # Contact between boundaries is allowed.
    return all(max(l, p) < min(r, q) for (l, r), (p, q) in zip(a, b))


def inside(box, room):
    return all(p <= l < r <= q for (l, r), (p, q) in zip(box, room))


def commands(scene, item, axis, sign, limits, target, protected, height, error):
    corners = scene['bounds_bottom'] + scene['bounds_top']
    room = tuple((round(min(t) * 1000), round(max(t) * 1000)) for t in zip(*corners))
    fixed = [solid(o) for o in scene['objects']]
    original = fixed.pop(item)

    def lane(strip, h):
        centre, width = strip
        b = [(10 * limits[0], 10 * limits[1]), (0, 10 * h),
             (10 * centre - 5 * width, 10 * centre + 5 * width)]
        return tuple(b if axis == 2 else b[::-1])

    lanes = [lane(target, height)]
    if protected:
        other = lane(protected, 120)
        if any(intersects(other, obj) for obj in [original] + fixed):
            raise ValueError('Protected lane must start clear')
        lanes.append(other)
    if any(not inside(b, room) for b in lanes):
        raise ValueError('Lane extends outside the test room')
    if any(intersects(b, f) for b in lanes for f in fixed):
        return []

    def envelope(lo, hi):
        # A continuous straight translation fills exactly this union of boxes.
        b = list(original)
        left, right = b[axis]
        a, c = sorted((10 * sign * lo, 10 * sign * hi))
        b[axis] = (left + a, right + c)
        return tuple(b)

    feasible = []
    for distance in range(0, 46, 5):
        tolerance = error if distance else 0
        path = envelope(0, distance + tolerance)
        final = envelope(distance - tolerance, distance + tolerance)
        if not inside(path, room) or any(intersects(path, f) for f in fixed):
            continue
        if not any(intersects(final, b) for b in lanes):
            feasible.append(distance)
    return feasible


def verify(path):
    if hashlib.sha256(path.read_bytes()).hexdigest() != SHA256:
        raise ValueError('Expected the pinned validation split of SSR-3DFRONT')
    scenes = pq.read_table(path, columns=['scene'])['scene']
    results = {}
    for panel, (row, *spec) in PANELS.items():
        profiles = [(175, 0), (175, 3)] if panel in 'CFJM' else [(120, 0), (175, 0)]
        scene = scenes[row].as_py()
        results[panel] = [commands(scene, *spec, h, e) for h, e in profiles]
    return results


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('validation', type=Path)
    print(json.dumps(verify(parser.parse_args().validation)))
