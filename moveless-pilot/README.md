# MoveLess | Development pilot

**How far must one item move to open a shortcut while keeping all sampled straight trips clear?** This package generates and scores a small, synthetic task on furnished rooms. It uses ReSpace scene records as input. All journeys are generated geometrically. No trained models, recorded trajectories or accessibility audits are involved.

## Reproduce the experiment

Extract the archive. From the directory containing this file, run the following in a fresh Python 3.11 environment. The tested versions are Python 3.11.9, NumPy 2.4.1 and PyArrow 23.0.1. Use normal Python settings with assertions enabled.

```sh
python -m pip install numpy==2.4.1 pyarrow==23.0.1
python -B get_data.py
python -B verify.py
python -B mini.py score local/target_only.jsonl
```

The archive contains four scripts, this guide and two aggregate result files. It contains no scene data. Review the [dataset terms](https://huggingface.co/datasets/gradient-spaces/SSR-3DFRONT/blob/main/README.md#license) before use. The authors refer users to the original 3D-FRONT terms.

1. `get_data.py` downloads the [pinned validation split](https://huggingface.co/datasets/gradient-spaces/SSR-3DFRONT/tree/b606183e56d972f85850125f9191932cbea654c3/data) of SSR-3DFRONT and checks its SHA-256 digest. For offline use, place that validation file beside the scripts as `ssr-val.parquet`. The loader checks an existing file without replacing it.
2. `verify.py` runs the vectorized search in `pilot.py` and the scalar search in `mini.py`. They share the room projection and trip sampler. The script compares minimum distances for every query, validates two simple controls and checks an edit on a copy of one structured scene. It regenerates `cases.csv`, `summary.json`, `verification.json` and the files under `local/`.
3. The final command scores the policy that takes a shortest edit for the target without checking other trips. After generation, the scorer needs only the Python standard library. The included `expected/` files hold the aggregate results. The regenerated verification file also contains the worked example.

## Expected findings

Of 1,465 validation records, 70 rooms meet the filters. Just 18 contain the 392 blocked straight segments. Testing each twice gives 784 queries, with paired conditions on the same journey.

| Placement along the movement axis | Target can be opened | Target can be opened and all other sampled straight trips kept | Conflict |
|---|---:|---:|---:|
| Exact | 47 | 46 | 1 |
| ±2 cm | 46 | 34 | 12 |

Each row has 392 targets. A conflict means at least one move opens the target but every such move disrupts a protected trip. The 12 conflicts in the second row occur in just three rooms. Only eight rooms contribute a successful target opening in either condition. These counts describe the search space. They do not measure model accuracy or prevalence in buildings.

## Geometry and cost

- **Rooms.** Use rectangular floor plans, projected bounding boxes and nearly upright items within 0.75° of a quarter turn. Snap the rotation and round box edges to millimetres. Ignore items centred at or above 1.7 m and descriptions matching ceiling, chandelier or pendant. Exclude layouts with overlapping or out-of-bounds boxes or no eligible movable item. Description matching is a heuristic.
- **Journeys.** Sample 2 m axis-aligned trips on a 20 cm grid for 60 and 70 cm square footprints. Both endpoints must be clear. A target has a blocked straight segment, even if a detour exists. Every originally clear segment of both widths in that room is protected.
- **Edits.** Translate one eligible object along one axis by 1 through 20 whole centimetres. Preserve identity, size and orientation. The full swept box must remain inside the room and avoid the other boxes. Boundary contact is allowed. Minimize the commanded distance, accepting all tied minima.
- **Tolerance.** Check every final position in the stated interval along the movement axis. A 20 cm command with ±2 cm error may move the item as far as 22 cm. The new and protected journeys must all work after the move. Traffic during installation is outside the task.
- **Detours.** An auxiliary analysis tests two-turn offsets of 5, 10 and 15 cm on either side for protected routes. The separate original-route witness in the CSV tests offsets up to 1 m in 5 cm steps. Neither is a general shortest-path solver.

The sample is mostly bedrooms. Doors, object use, agent interactions and turning dynamics are absent. Treat the results as development checks only. They cannot establish real-world accessibility.

## Test another policy

Use only `local/rooms.jsonl` and `local/queries.jsonl` as inputs. Match a query's `room` to a room's `id`. Coordinates and `error_mm` are in millimetres. Bounds and boxes are `[min_x, min_z, max_x, max_z]`. Trips are `[start_x, start_z, positive_axis, width]`. Endpoints are 2,000 mm apart. A submitted object index must be one of the zero-based indices in `movable`.

Return one JSON object per line, using real query IDs in place of the illustrative IDs below.

```json
{"id":"query-A","status":"move","object":0,"direction":"+x","cm":9}
{"id":"query-B","status":"infeasible"}
```

Use `+x`, `-x`, `+z` or `-z` for direction. Use `infeasible` when no permitted edit meets every condition. Keep `local/key.jsonl`, the baselines and all diagnostic outputs out of the model input. Score with `python -B mini.py score predictions.jsonl`.

The scorer checks minimum and valid repairs, harmful moves, excess centimetres among valid repairs and correct rejections separately. Missing or invalid moves receive no credit. The optional macro score weights minimum solutions, correct conflict rejections and correct other rejections equally. A single nominal conflict dominates one of those groups. Avoid ranking systems on that score.

## Source acknowledgements

- Martin JJ. Bucher and Iro Armeni. [ReSpace: Text-Driven Autoregressive 3D Indoor Scene Synthesis and Editing](https://arxiv.org/abs/2506.02459), 2025. [Gradient Spaces SSR-3DFRONT](https://huggingface.co/datasets/gradient-spaces/SSR-3DFRONT).
- Huan Fu and colleagues. [3D-FRONT: 3D Furnished Rooms with layOuts and semaNTics](https://arxiv.org/abs/2011.09127).
