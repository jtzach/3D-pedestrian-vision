# Can a later doorway resolve an earlier turn?

This demonstration fills gaps in a sequence of route instructions using an annotated landmark graph. It compares a local decision with a search that keeps alternative interpretations until the final destination. Both cases are synthetic. The program runs offline, uses no model or video, and reports no benchmark results.

## Run

Use Python 3.8 or later. From this folder, run the following commands.

```sh
python route_solver.py
python route_solver.py lower.json
python route_solver.py example.json --json
python -m unittest -v
```

In `example.json`, start at Door 1 facing east. Walk to the clock, turn, reach a bench, turn again, reach a gate and continue to the platform. Both benches and both gates share their respective labels.

| Case | Full search | Greedy search |
|---|---|---|
| Upper platform | L R via North, score 0.65 | R L via South fails at step 6 |
| Lower platform | R L via South, score 0.95 | R L via South, score 0.95 |

The local policy commits after each named movement. It chooses the southern bench because its link has the higher confidence. Only at the last instruction does the missing connection from the southern gate matter. The second fixture switches the final connection to the south while keeping the entire instruction sequence unchanged.

## Input

* Set `source` to `synthetic`, `human` or `model`. This declares how you obtained the graph. The algorithm is identical in each case.
* Give each node a unique ID, numeric plan coordinates `x` and `y`, an integer `floor` and optional shared `aliases`. Names are case-sensitive. Use the same coordinate system throughout. East is positive x and north is positive y.
* Each directed link has `from`, `to` and `confidence` in [0, 1]. Zero excludes the link. A same-floor link denotes one unobstructed forward instruction on a cardinal axis. Annotate both directions if both are available. The program cannot independently check walls. Coordinates alone never create an edge.
* A link changing floors represents one staircase action. The sign of the floor change determines up or down. Optional `entry` limits the approach heading. Optional `exit` sets the new heading. By default stairs accept any heading and preserve it.
* Set `start` to one ID and `heading` to E, N, W or S. Set `goal` to an ID or alias. Each instruction is one of `{"move":"bench"}`, `{"turn":"L"}`, `{"stairs":"up"}` or `{"slot":["L","R","U","up","down"]}`. A slot may list any nonempty subset. L and R are quarter turns, U turns around. Turns are in place.

## Search and scoring

After each instruction, keep the highest product of traversed link weights for every distinct combination of node, heading and answer prefix. Within one combination, any future continuation is available to every earlier path and multiplies its score by the same positive factor. Retaining just the maximum is therefore exact under this scoring rule. The score is a ranking heuristic. Extra traversals can reduce it and repeated observations can be correlated.

These statuses describe the candidates a method retained. Only the full search covers every supported sequence. The greedy baseline can break a tie early or fail even on a solvable map.

* `resolved` means one retained sequence has the highest score. Multiple physical paths can support it.
* `ambiguous` means different sequences tie for first. The solver compares exact fractions of the parsed decimal weights before rounding for display.
* `unsupported` means no complete answer survived the search. A missing annotation or an early greedy decision could explain this.
* `ranked` contains one witness path per supported sequence. `eliminated` records when each failed prefix first lost every continuation, including a final goal check after the last instruction.
* `forced_choice` provides a deterministic answer for evaluation formats that require one. Ties follow input order. If no answer survives, the solver keeps the highest scoring prefix on the last reachable frontier and fills unseen slots with their first listed actions. Always retain the status and report forced guesses separately.

## Paired error analysis

After parsing results with the [official evaluator](https://github.com/spatial4d-bench/spatial4d/tree/90e9049d48208c6ca1503a5575fb13e6453f4094), use `python paired.py labels.json direct.json search.json` for a separate, local diagnostic. Keep truth separate from predictions during inference. The inputs below illustrate the format with an invented ID.

```json
[{"id":"q1","group":"home-01","answer":["A","B"]}]
```

In the two prediction files, use the same ID and an ordered array of parsed option letters. Omit the group and include an optional boolean `fallback` on search predictions. Use an empty answer or null for a parsing failure. A repeated action needs a repeated letter. Never assume that left always maps to A. Read the mapping for that item.

The script joins by ID and rejects duplicates and unexpected predictions. Missing predictions count as incorrect. It reports paired wins and losses relative to the first prediction file, group sizes, first mismatched blanks and the change in exact-match percentage. With at least ten groups it adds a paired percentile bootstrap interval using 2,000 resamples of entire groups. This threshold is a reporting convention. Check the number and independence of homes before interpreting intervals. Missing or incomplete annotations require review. The script does not read raw model prose or replace the official scorer.

## Research use

The [Spatial4D-Bench paper](https://arxiv.org/html/2601.00092v2) and its [Route Plan examples](https://spatial4d-bench.github.io/spatial4d/) motivate this task. The graph, instructions and tests here are original illustrations. The tests include two sofas with the same label and heading that can only be distinguished by a later doorway.

For an experiment, obtain the graph from the same visual input available to the direct-answer baseline. Keep answer keys hidden during graph construction. Evaluate human maps separately as an oracle condition. The program expects preprocessed instructions and idealized headings. Mapping real videos, resolving open-ended language and scoring the official answer format are separate steps.

With k missing actions the full answer list can grow as 5^k. For larger tasks, first prune states that cannot reach the goal under the remaining instructions. If only a few answers are needed, retain the best distinct prefixes per node and heading up to the desired rank, including boundary ties. Full ranking and failure diagnostics still require broader search.
