# MoveLess development pilot audit

These are geometric diagnostics on artificial trips in 18 projected rooms from [ReSpace SSR-3DFRONT](https://huggingface.co/datasets/gradient-spaces/SSR-3DFRONT). No learned model was tested. No source scenes are included.

## Reproduce

Generate the original pilot’s local files using its [reproduction guide](https://github.com/jtzach/3D-pedestrian-vision/tree/main/moveless-pilot), then pass the path to its generated `local` directory. Both scripts use Python 3.11 and the standard library only. Leave assertions enabled. Keep the two scripts in the same folder.

```sh
python -B audit.py path/to/generated/local
python -B pairs.py path/to/generated/local
```

With no directory argument, the scripts use `../../moveless-pilot/local` relative to the audit folder. The supplied text files are the expected outputs.

## What makes the pilot easy?

Each target has a fixed straight strip with clear endpoints. Only one object can move at most 20 cm. A longitudinal move cannot clear the whole strip because the traveller’s footprint already occupies 60–70 cm at each endpoint. At most one perpendicular direction fits the budget. The minimum command is the smaller overlap plus the error allowance rounded up to whole centimetres. A longer shift cannot escape a newly obstructed protected strip, either, given its minimum width of 60 cm. One candidate sweep and a set of rectangle comparisons therefore suffice.

[The baseline audit](audit.txt) tests this prediction against every saved query. Always rejecting scores 704/784 on exact query accuracy. The simple target-only approach scores 771/784, despite harming protected trips on every one of the 13 conflicts. Both receive 66.67% under the optional class-balanced metric in each error condition. The one-candidate geometric rule with protection reproduces every reference answer. Ten of 18 rooms contain no successful repairs.

## Paired comparisons

[The paired analysis](pairs.txt) independently reconstructs all physical placements and checks the full legal command set for all 784 queries against the saved key. A valid action is the same object, signed translation axis and commanded distance. A minimum action has the least cost among all valid actions. An initially clear trip has a valid zero-cost option. An impossible request has no valid action at all.

The 392 placement pairs fix room, origin, destination and width. Of these, 34 are solvable under both exact and ±2 cm axial placement, 12 lose feasibility and 346 are infeasible under both. All 34 jointly solvable pairs admit a shared valid command. None admits a shared minimum command. Each robust minimum costs 2 cm more.

The 159 width pairs fix room, origin and destination, with both endpoints usable and both straight paths blocked for both square footprints. The following counts are matched, so each row refers to a set of shared physical locations.

| 60 cm exact | 60 cm ±2 | 70 cm exact | 70 cm ±2 | Families |
|---|---|---|---|---:|
| Infeasible | Infeasible | Infeasible | Infeasible | 141 |
| Solvable | Solvable | Solvable | Infeasible | 12 |
| Solvable | Solvable | Solvable | Solvable | 6 |

All 18 jointly solvable exact-width comparisons and all 6 jointly solvable robust-width comparisons admit a common valid command, with the wider minimum always 5 cm larger. Across the 12 families changing feasibility, 11 lose a solution because of protected trips and one becomes impossible even for the target alone. A separate protected-trip conflict already exists at exact placement.

The width subset excludes already-clear paths and unusable endpoints. An additional seven cases need zero edits at 60 cm and have blocked straight paths at 70 cm. Only one of these seven has a protective repair at 70 cm. The 18 retained rooms omit rooms without blocked targets. The probes overlap, and only three rooms contribute the 12 width-by-error reversals. These are development diagnostics, with no estimate of real-world prevalence.
