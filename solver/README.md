# Can a later doorway resolve an earlier turn?

This demonstration fills gaps in a sequence of route instructions using an annotated landmark graph. It compares a local decision with a search that keeps alternative interpretations until the final destination. Both cases are synthetic. The program runs offline, uses no model or video, and reports no benchmark results.

## Run

Use Python 3.8 or later. From this folder, run the following commands.

```sh
python route_solver.py
python route_solver.py lower.json
python route_solver.py example.json --json
python compact.py example.json
python evidence.py --audit
python evidence.py --compare
python gate_geometry.py --tour A
python -m unittest -v
```

In `example.json`, start at Door 1 facing east. Walk to the clock, turn, reach a bench, turn again, reach a gate and continue to the platform. Both benches and both gates share their respective labels.

| Case | Full search | Greedy search |
|---|---|---|
| Upper platform | L R via North, score 0.65 | R L via South fails at step 6 |
| Lower platform | R L via South, score 0.95 | R L via South, score 0.95 |

The local policy commits after each named movement. It chooses the southern bench because its link has the higher confidence. Only at the last instruction does the missing connection from the southern gate matter. The second fixture switches the final connection to the south while keeping the entire instruction sequence unchanged.

## When is each turn determined?

Run `python compact.py`. The two blanks occur at instructions 2 and 4. Both can still be filled in two ways after instruction 5. The final movement to the platform at instruction 6 makes each answer unique. Swapping the open gate reverses both answers and leaves the timing of the evidence unchanged.

| Instruction reached | Complete turn pairs still possible, including future choices |
| --- | ---: |
| Reach the clock | 25 |
| Reach a bench | 10 |
| Reach a gate | 2 |
| Reach the platform | 1 |

For each blank, `possible` lists the actions appearing in at least one complete route. `fixed_at` is the earliest instruction after which all remaining interpretations agree on that action. The terminal goal check has its own index, one beyond the last instruction. A null value means no action is logically forced. These indices measure how far ahead the solver must read in the **directions** on a supplied graph. They are not video timestamps.

For each complete question, `support` distinguishes a unique answer, multiple possible answers and no supported answer. The separate `status` field reports the outcome of ranking by weight. A preferred answer can have alternatives. Conversely, many physical walks can all require the same turns. If the best distinct sequences tie or none survive, `top_sequence` is null. A missing edge can make an uncertain turn appear unique, so all deductions are conditional on the supplied graph.

### How the compact search works

The forward pass keeps one best answer prefix per position and heading, recording whether a different prefix ties it. Identical poses have identical future options. A lower-scoring prefix cannot overtake the best through the same continuation. A shared prefix index prevents multiple physical paths spelling the same answer from being counted as different answers.

The backward pass uses **all** reachable transitions, including those with lower scores. For each action at a blank it finds how long that action can remain consistent with the subsequent directions. If just one action reaches the goal, the action first becomes unavoidable one instruction after the last rival dies out. No enumeration of complete answer strings is needed. The work scales with the states and links checked across instruction layers, apart from exact arithmetic costs. Use `route_solver.py` instead when every ranked sequence or its witness path is needed.

### Checks against enumeration

`test_exhaustive.py` independently enumerates every walk in 360 deterministic synthetic cases combining ten instruction patterns, four initial headings, three stair settings and three weight settings. `test_compact.py` truncates each case at every instruction and compares the possible actions against the compact solver. All 360 cases share a small graph family. Counts are for software testing, with no inference about performance on videos.

| Possible sequences | Cases | What the weights show |
| --- | ---: | --- |
| One | 78 | 36 of these admit several physical walks with that same answer |
| Several | 141 | 34 have one highest-scoring sequence and 107 tie at the top |
| None | 141 | No complete answer is supported by the graph |

The suite also checks reflected and rotated station layouts, removed links, a destination-only constraint and a 64-blank case with 2⁶⁴ turn strings. The long case tests the compact search alone.

## Which gate did the camera see?

Two short simulated clips each track a gate marker from three camera positions. Clip 1 reports a closed passage. Clip 2 reports an open passage. The detections carry no gate ID. The question is whether the open passage belongs to the upper or lower route. The traveller starts facing up in these plans.

![Tours A and B have identical image points and opposite camera paths.](../gate-poses.svg)

Run `python gate_geometry.py --tour A` and substitute B, C or D. The diagrams on the site illustrate the following fixed cases.

| Tour | What changes across the pair | Marker in clip 2 | Turn sequence | Item letters |
| --- | --- | --- | --- | --- |
| A | Same image points, different camera paths | Upper | Left, right | C, A |
| B | Same image points, different camera paths | Lower | Right, left | A, C |
| C | Same camera path, different image points | Upper | Left, right | C, A |
| D | Same camera path, different image points | Lower | Right, left | A, C |

![Tours C and D share the same camera centres and differ in image points.](../gate-pixels.svg)

In A and B, both markers appear at columns 240, 320 and 400. Exchanging the two trajectories reverses the association. A shortcut using only the camera’s location could solve this pair. In C and D both clips follow **the same trajectory**. Exchanging only the image measurements now reverses the answer. Neither input alone distinguishes both pairs. These are different layouts. A separate test generates 21 changes of viewpoint within a fixed layout and checks that the answer stays left, right.

### Connection to WildGS-SLAM

The [WildGS-SLAM exporter](https://github.com/GradientSpaces/WildGS-SLAM/blob/be187eabbe6862cef3cfe87031ee2e64ad8c4cec/src/utils/eval_traj.py#L143-L209) writes `traj/est_poses_full.txt` before alignment to reference poses. Each row gives the input frame index, camera centre and camera-to-world quaternion in the order `i tx ty tz qx qy qz qw`. The prototype reads that format. Its [six pose rows](simulated_poses.txt) are synthetic. We have not run SLAM on the benchmark.

The [track file](gate_tracks.json) supplies pinhole intrinsics in the order `fx, fy, cx, cy`, undistorted image points, shot IDs, optional passage states and two candidate marker positions in the trajectory coordinate system. The camera axes point right, down and forward. For the station, one marker identifies one directed gate-to-platform link. The other station links remain fixed. To replace both inputs, use `python gate_geometry.py --poses poses.txt --tracks tracks.json`. The replacement tracks must refer to the same station links and use frame IDs distinct from the fixed observations.

1. Discard the original gate observations. Cast rays through the supplied image points. Estimate the 3D marker position by minimizing the sum of squared perpendicular distances to the rays. The fit receives no passage state.
2. Reject a track at a cut, missing pose, insufficient parallax, negative depth or inconsistent reprojection. Require two distinct camera centres with a ray angle between 5° and 175° and a maximum fitting error of 3 pixels. Accept a unique registered marker within 0.35 scene units and 8 pixels in every view. These are illustrative thresholds for this simulation.
3. Transfer only explicitly observed open or blocked states to the matched link. A reconstructed marker alone leaves the passage unknown. Run the evidence check below. `--hide 100 102` removes both neighbouring views of the closed gate before fitting. Seeing the state in frame 101 alone no longer tells this conservative test which gate was closed.

The two clips require a common coordinate system and scale. Separate SLAM runs do not establish that alignment automatically. Coherent registration errors can give a confident wrong answer even with small reprojection error. In real tours, log missing intrinsics, cuts, weak overlap and tracking failures. Measure association errors against an independent map before attributing gains to route search.

## What can the observations establish?

Run `python evidence.py --audit` on [the synthetic station observations](observations.json). The solver knows the two gates exist. It receives no constraint on how many are open. Frames 1–12 are invented IDs for testing. They have no connection to the timestamps of the real walkthrough on the project page.

| What the solver sees | Confirmed paths | Possible paths | Result |
| --- | --- | --- | --- |
| Both gate observations | Upper | Upper | Left, right |
| `--hide 7` removes the view of the closed lower gate | Upper | Either | Ambiguous |
| `--hide 12` removes the view of the open upper gate | None | Upper | Insufficient evidence |
| `--hide 7 12` removes both views | None | Either | Ambiguous |

Omitting any other single frame leaves the result unchanged. Repeat observations support those links. In this example the option mapping is deliberately shuffled, so left then right must produce **C, A**. The frame audit removes link observations only. It holds geometry, candidate links, scores and poses fixed. It cannot establish the effect of deleting pixels on a visual model.

`test_evidence.py` checks all 4,096 subsets of the twelve frames in each gate layout against an independent calculation using the two physical paths. Across these 8,192 software checks, 864 subsets support one answer, 3,232 leave just one possible route without enough evidence to confirm it and 4,096 leave both routes possible. These counts describe the fixture design.

### Input and evidence rule

Start from the [graph format below](#input). Replace `start` and `heading` with a nonempty `poses` array of paired start IDs and headings. Add a string `id` and an `options` object mapping the item's uppercase letters to distinct actions. Each slot must contain exactly those actions. Supply no answer key. Treat `source` as a declaration of where the observations came from.

List **all candidate directed links** for the question, even across a camera cut. Include a positive weight and two arrays per link, `open` and `blocked`, containing frame IDs with evidence of a passage or obstruction. A frame ID is a nonnegative integer local to the item. Merge repeated observations of a directed link before input. Use a single pair of stair headings per directed link. An observation in the opposite direction does not confirm the requested direction.

* The confirmed graph contains every link with open evidence and no blocked evidence.
* The possible graph adds links with neither observation and those with conflicting observations. A link seen only as blocked is excluded from both graphs.
* Run the compact search on both graphs for every paired start and heading. Each traversal of a confirmed witness lists the supporting frames. In-place turns use no link. `preferred` is the highest-ranked sequence on the possible graph if there is a unique winner. A low-scoring rival still counts as possible.

The result is `supported` only if every supplied pose has a confirmed route and all possible routes agree on the entire sequence. Two viable sequences give `ambiguous`. No possible completion at any pose gives `unsupported`. A single possible sequence with a missing confirmed route at one or more poses gives `insufficient`. This is a conservative test on a static graph. An omitted candidate or a mistaken observation can create false certainty. Mutually exclusive uncertain links treated as jointly possible can trigger unnecessary fallbacks.

### Fallback and scoring

Use `python evidence.py --hide 7 --direct direct-item.json` to supply a prediction made independently on the same item. An example file is `{"id":"station-01","answer":["A","C"]}`. The example prediction is intentionally wrong. Use null for an unparseable direct answer. Each report contains one `prediction` object. Collect these in an array for [paired analysis](#paired-error-analysis). If evidence is inconclusive, the program uses the direct prediction and marks `fallback` true. With no direct file it returns a null answer in that case, which counts as an error. The adapter takes normalized data and never calls a model.

### Matched search comparison

Run `python evidence.py --compare` to see the primary conservative answer alongside two ranked controls. Both controls get the same possible graph, including uncertain links, the same scores and the same starting poses. The controls omit the requirement for an independently confirmed path. Add `--direct direct-item.json` to use the same direct prediction as fallback for all three outputs.

* `ranked_local` commits to one state at each intermediate named landmark. If several states share the best score it stops and records the step and number of tied states in `local_tie`. The order of options never decides a prediction.
* `ranked_full` retains alternatives until the destination. At the final instruction, both methods check the goal and compare distinct complete answers. Several equally weighted walks can support the same answer.
* Each method requires a single best sequence shared by all starting poses. Ties, missing completions and disagreement between poses trigger the direct fallback if supplied. Keep all questions in the main comparison and report local ties separately.

In the original station the local method reaches the wrong gate and needs the fallback. Full search gives left, right. With `--hide 7` both ranked controls choose right, left, while the conservative method falls back because either gate could be open.

## Input

* Set `source` to `synthetic`, `human` or `model`. This declares how you obtained the graph. The algorithm is identical in each case.
* Give each node a unique ID, numeric plan coordinates `x` and `y`, an integer `floor` and optional shared `aliases`. Names are case-sensitive. Use the same coordinate system throughout. East is positive x and north is positive y.
* Each directed link has `from`, `to` and `confidence` in [0, 1]. Zero excludes the link. A same-floor link denotes one unobstructed forward instruction on a cardinal axis. Annotate both directions if both are available. The program cannot independently check walls. Coordinates alone never create an edge.
* A link changing floors represents one staircase action. The sign of the floor change determines up or down. Optional `entry` limits the approach heading. Optional `exit` sets the new heading. By default stairs accept any heading and preserve it.
* Set `start` to one ID and `heading` to E, N, W or S. Set `goal` to an ID or alias. Each instruction is one of `{"move":"bench"}`, `{"turn":"L"}`, `{"stairs":"up"}` or `{"slot":["L","R","U","up","down"]}`. A slot may list any nonempty subset. L and R are quarter turns, U turns around. Turns are in place.

## Search and scoring

After each instruction, keep the highest product of traversed link weights for every distinct combination of node, heading and answer prefix. Within one combination, any future continuation is available to every earlier path and multiplies its score by the same positive factor. Retaining just the maximum is therefore exact under this scoring rule. The score is a ranking heuristic. Extra traversals can reduce it and repeated observations can be correlated.

These statuses describe the candidates a method retained. Only the full search covers every supported sequence. The greedy baseline can encounter a local tie or fail even on a solvable map.

* `resolved` means one retained sequence has the highest score. Multiple physical paths can support it.
* `ambiguous` means different sequences tie for first, or the greedy method encountered a `local_tie` before it could complete the route. The solver compares exact fractions of the parsed decimal weights before rounding for display.
* `unsupported` means no complete answer survived the search. A missing annotation or an early greedy decision could explain this.
* `ranked` contains one witness path per supported sequence. `eliminated` records when each failed prefix first lost every continuation, including a final goal check after the last instruction.
* `forced_choice` is a diagnostic guess. For a terminal tie it takes the first ranked sequence. For a local tie it takes the lexicographically first tied prefix. If no answer survives, it keeps a highest-scoring prefix on the last reachable frontier. Unseen slots use their first listed actions. The matched comparison never uses these guesses.

## Official Route Plan scoring

The optional [scoring adapter](official_route.py) runs the authors’ [Spatial4D evaluator](https://github.com/spatial4d-bench/spatial4d/tree/90e9049d48208c6ca1503a5575fb13e6453f4094) in rule-based mode. It needs Python 3.10+ and a trusted local copy of that repository's evaluation branch. No service, model or dataset is needed to check the scorer. From this folder, put the evaluator outside the proposal repository.

```sh
git clone --single-branch --branch evaluation https://github.com/spatial4d-bench/spatial4d.git ../../spatial4d-evaluation
git -C ../../spatial4d-evaluation checkout --detach 90e9049d48208c6ca1503a5575fb13e6453f4094
python official_route.py ../../spatial4d-evaluation check
```

The check compares every two-letter prediction against every two-letter reference over five choices. All **625 comparisons** matched ordered equality, including repeated actions. The scorer also gave zero for a short answer, an extra action, an empty reply, a missing row and a failed inference with the right letters. Finally it accepted the decoder's C, A on the shuffled station item. These 631 checks validate the interface. They give no estimate of video accuracy.

### With an authorized QA file

Use the full roster of the chosen split and new output paths outside the source tree. The following commands illustrate a run with a separate private data directory.

```sh
python official_route.py ../../spatial4d-evaluation blind ../../private/route_plan.json ../../private/questions.json
python official_route.py ../../spatial4d-evaluation score ../../private/route_plan.json ../../private/predictions.json ../../private/scores.json
```

1. Run `blind` before inference. It uses the official QA reader and exports only the ID, question, options and supplied media paths. Inspect the question text for leaked answers and verify media separately. Supply the model only the intended question, choices and media. Keep the original annotations and all scoring reports away from inference.
2. Freeze predictions between commands. Save a JSON array, one row per question. For raw model replies use `{"id":"q1","model_answer":"C, A"}`. Preserve the reference runner’s `inference_status` (`ok` or `failed`) and `inference_error`. The adapter accepts `error` as a failure and rejects unrecognized statuses. For the graph method use the evidence report's `prediction` object, for example `{"id":"q1","answer":["C","A"],"fallback":false}`. Use the same answer format for all methods and report parsing failures.
3. Run `score` after prediction. It obtains references exclusively from the QA file, rejects duplicate or unexpected IDs and keeps missing predictions in the denominator. The original evaluator processes a temporary result file with `judge=None`. Read `task_scores.route_plan`, including sample count and failure groups. A task-only run has `benchmark_complete=false`. The output contains labels. Its `parsed_predictions` array is suitable for the paired analysis below.

**Option audit.** In all three [published examples](https://github.com/spatial4d-bench/spatial4d/blob/0f2ec818e01ae22918538df2a07aa83f45456605/index.html#L2213-L2252), the prompts enumerate A–E while the displayed option arrays have four entries. The adapter flags this particular wording in `blind` and records discrepancies under `option_warnings` in the report. It never fabricates a fifth option. Check the actual release independently before freezing the mapping. The examples alone cannot establish what the released annotations contain.

## Paired error analysis

After parsing results with the [official evaluator](https://github.com/spatial4d-bench/spatial4d/tree/90e9049d48208c6ca1503a5575fb13e6453f4094), use `python paired.py labels.json direct.json search.json` for a separate, local diagnostic. Keep truth separate from predictions during inference. The inputs below illustrate the format with an invented ID.

```json
[{"id":"q1","group":"home-01","answer":["A","B"]}]
```

In the two prediction files, use the same ID and an ordered array of parsed option letters. Omit the group and preserve the boolean `fallback` on both methods when comparing graph decoders. Missing flags default to false. Use an empty answer or null for a parsing failure. A repeated action needs a repeated letter. Never assume that left always maps to A. Read the mapping for that item.

`outcomes_by_fallback` separates wins and losses according to whether neither, one or both decoders used a direct fallback. In the matched comparison, `shared_fallback_disagreements` should be zero because both methods reuse the same precomputed reply. Investigate any disagreement before interpreting scores. Always report the full denominator. Fallback subsets are diagnostic and depend on method behaviour.

The script joins by ID and rejects duplicates and unexpected predictions. Missing predictions count as incorrect. It reports paired wins and losses relative to the first prediction file, group sizes, first mismatched blanks and the change in exact-match percentage. With at least ten groups it adds a paired percentile bootstrap interval using 2,000 resamples of entire groups. This threshold is a reporting convention. Check the number and independence of homes before interpreting intervals. Missing or incomplete annotations require review. The script does not read raw model prose or replace the official scorer.

## Research use

The [Spatial4D-Bench paper](https://arxiv.org/html/2601.00092v2) and its [Route Plan examples](https://spatial4d-bench.github.io/spatial4d/) motivate this task. The graph, instructions and tests here are original illustrations. The tests include two sofas with the same label and heading that can only be distinguished by a later doorway.

For an experiment, obtain the graph from the same visual input available to the direct-answer baseline. Keep answer keys hidden during graph construction. Evaluate human maps separately as an oracle condition. The program expects preprocessed instructions and idealized headings. Mapping real videos, resolving open-ended language and scoring the official answer format are separate steps.

With k missing actions the full answer list can grow as 5^k. For larger tasks, first prune states that cannot reach the goal under the remaining instructions. If only a few answers are needed, retain the best distinct prefixes per node and heading up to the desired rank, including boundary ties. Full ranking and failure diagnostics still require broader search.
