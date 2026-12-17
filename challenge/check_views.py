"""Independent ray-to-rectangle validation of the MoveLess sensor experiment.

Run from the challenge directory using NumPy:
python -B check_views.py scenes.json reference.json
The second input is the JSON produced by check_joint.py --policy.
Each sensor is centred at a cell which is free in every world. A wall, fixed
item or unknown item is a closed unit square. Responses are actual first-hit
distances. The sensor has no measurement noise. No-hit is encoded as infinity.
"""
import argparse
import json
import math
from pathlib import Path

import numpy as np


def intersections(width, height, count, horizon):
    """Return exact slab-entry distances for all relative centres and angles."""
    dx, dy = np.meshgrid(np.arange(1-width, width), np.arange(1-height, height))
    angle = 2 * np.pi * (np.arange(count) + 3 / 8) / count
    vec = np.stack((np.cos(angle), np.sin(angle)), axis=-1)
    offsets = np.stack((dx, dy), axis=-1)[:, :, None, :]
    a, b = (offsets - .5) / vec, (offsets + .5) / vec
    near = np.minimum(a, b).max(axis=-1)
    far = np.maximum(a, b).min(axis=-1)
    return np.where((near > 0) & (near <= far) & (near <= horizon), near, np.inf)


def evaluate(scene, answer_sets, lookup, separate=None):
    width = len(scene['grid'][0])
    height = len(scene['grid'])
    fixed = {(x, y) for y, row in enumerate(scene['grid'])
             for x, ch in enumerate(row) if ch == '#'}
    fixed.update((x, y) for x, y, _, _ in scene['objects'])
    unknown = [tuple(p) for p in scene['hidden']]
    alternate = [tuple(p) for p in scene.get('alternates', [])]
    excluded = fixed.union(unknown, alternate)
    origins = [(x, y) for y in range(height) for x in range(width)
               if (x, y) not in excluded]
    cx, cy = np.array(origins).T

    def rays(x, y):
        return lookup[height-1 + y-cy, width-1 + x-cx]

    base = np.full((len(origins), lookup.shape[2]), np.inf)
    for x, y in fixed:
        np.minimum(base, rays(x, y), out=base)
    worlds = len(answer_sets)
    assert worlds == 1 << len(unknown)
    readings = np.broadcast_to(base, (worlds,) + base.shape).copy()
    for i, point in enumerate(unknown):
        blocked = ((np.arange(worlds) >> i) & 1).astype(bool)
        readings[blocked] = np.minimum(readings[blocked], rays(*point))
        if alternate:
            readings[~blocked] = np.minimum(readings[~blocked], rays(*alternate[i]))
    opts = [set(row) for row in answer_sets]
    solo = [set(row) for row in separate] if separate else None
    scores = []
    for sensor, (x, y) in enumerate(origins):
        groups = {}
        for w in range(worlds):
            key = readings[w, sensor].tobytes()
            groups.setdefault(key, []).append(w)
        # Entropy = log2(N) - log2(product(n_j ** n_j)) / N. Compare the
        # integer product directly to preserve exact ties without rounding.
        product = math.prod(len(group) ** len(group) for group in groups.values())
        covered = sum(len(group) for group in groups.values()
                      if set.intersection(*(opts[w] for w in group)))
        proxy = sum(len(group) for group in groups.values()
                    if set.intersection(*(solo[w] for w in group))) if solo else 0
        scores.append((product, covered, x, y, proxy))
    minimum = min(r[0] for r in scores)
    top = [r[1] for r in scores if r[0] == minimum]
    chosen = min(scores, key=lambda row: (-row[4],row[0],row[3],row[2]))
    return {**({'separateProxy': chosen[1]} if solo else {}), 'sensors': len(scores),
            'random': sum(r[1] for r in scores)/len(scores),
            'entropyRandomTie': sum(top)/len(top),
            'entropyBestTie': max(top),
            'decision': max(r[1] for r in scores)}


def experiment(scenes, reference, n, horizon):
    lookups, rows = {}, {}
    for scene in scenes:
        shape = len(scene['grid'][0]), len(scene['grid'])
        if shape not in lookups:
            lookups[shape] = intersections(*shape, n, horizon)
        key = scene['id']
        rows[key] = evaluate(scene, reference[key]['sets'], lookups[shape], reference[key].get('travel'))
    summary = {k: sum(row[k] for row in rows.values()) for k in next(iter(rows.values()))}
    strict = [k for k, v in rows.items() if v['decision'] > v['entropyBestTie']]
    return dict(rays=n, range=horizon, **summary, strict=len(strict), examples=strict)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('scenes', type=Path)
    parser.add_argument('reference', type=Path)
    parser.add_argument('--sensitivity', action='store_true')
    args = parser.parse_args()
    s = json.loads(args.scenes.read_text(encoding='utf-8-sig'))
    r = json.loads(args.reference.read_text(encoding='utf-8-sig'))
    parameters = [(72, 8)]
    if args.sensitivity:
        parameters.extend([(36, 8), (144, 8), (72, 4), (72, 16)])
    for n, horizon in parameters:
        print(json.dumps(experiment(s, r, n, horizon)), flush=True)
