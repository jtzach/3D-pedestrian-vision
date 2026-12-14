# Recovering missing turns from a walkthrough

[Read the proposal and try the station](https://jtzach.github.io/3D-pedestrian-vision/)

The proposed study asks whether a model can improve on **Spatial4D-Bench Route Plan** by keeping several possible positions and headings until the whole instruction has been checked. The target is the fraction of questions for which **every missing action** is correct, in order.

The interactive station and Python search are working prototypes. A 3D test links simulated camera observations to a supplied station graph. Estimating those observations from video and measuring benchmark accuracy remain research goals.

## Reproduce the example

Python 3.8+ with no external packages is sufficient.

```sh
cd solver
python route_solver.py example.json
python route_solver.py lower.json
python compact.py
python evidence.py --audit
python evidence.py --compare
python gate_geometry.py --tour A
python -m unittest -v
```

At the clock, two paths lead to visually similar benches. The match scores 0.65 and 0.95 are fixed illustrative inputs. A local rule prefers the second. Both turn sequences reach a gate. Only one continues to the platform. Swapping the final link leaves the wording and local evidence unchanged.

| Map | Local decision | Full sequence | Last instruction |
| --- | --- | --- | --- |
| Upper gate open | Right, left | Left, right | Only the full search reaches the platform |
| Lower gate open | Right, left | Right, left | Both reach the platform |

The [decoder](solver/README.md) retains the best supporting path per landmark instance, floor, heading and answer prefix. It handles repeated labels and stairs. The browser independently enumerates all 25 turn pairs. The [compact search](solver/README.md#when-is-each-turn-determined) also identifies when each turn becomes unavoidable. In this example both turns remain open until instruction 6. The code assumes a supplied graph and cannot certify walkability from pixels.

**Which observation settles the answer?** The [frame audit](solver/README.md#what-can-the-observations-establish) tests 12 simulated observations one frame at a time. Hide frame 7, which shows the lower gate closed. The upper route is still visible, yet both turn sequences are now possible. Hide frame 12 instead. Only the upper route remains possible, but there is no evidence it reaches the platform. This distinction motivates an experiment on what video coverage the model needs.

**Which gate was observed?** The [3D test](solver/README.md#which-gate-did-the-camera-see) reads the [WildGS-SLAM camera pose format](https://github.com/GradientSpaces/WildGS-SLAM/blob/be187eabbe6862cef3cfe87031ee2e64ad8c4cec/src/utils/eval_traj.py#L197-L209). In one pair of simulations, only the camera positions distinguish the two answers. In another pair, only the image points distinguish them. Both tests require associating a passage state with the right location. A separate control moves the camera within one unchanged scene and checks that the traveller’s turns stay the same.

## Experiment

**Primary hypothesis.** On the same held-out homes and with the same model and frame budget, delaying commitment to a landmark and heading increases whole-sequence accuracy over a direct video answer. The comparison with a one-match decoder tests whether keeping alternatives contributes beyond the representation. A positive point estimate alone would be preliminary evidence.

**Data gate.** The [project release](https://spatial4d-bench.github.io/spatial4d/) lists a mini version. The [evaluation repo](https://github.com/spatial4d-bench/spatial4d/tree/90e9049d48208c6ca1503a5575fb13e6453f4094) provides code and expects separately obtained QA and media. Before running, verify permission, available split, unique IDs, video readability, answer option mapping, blank counts, room tags and home identifiers. Report the actual denominator and release version. If only a subset is available, label the study as a pilot and avoid comparisons to the full leaderboard. Use the three public examples for development only.

**Splitting.** Reserve entire dwellings. If homes cannot be matched reliably, group by source walkthrough, report the limitation and check for near duplicates. Freeze parsing rules, thresholds, prompts, fallback and candidate count before evaluation. Keep labels and published answers out of the system inputs.

**From video to answers.**

1. Start with one available video-language model. Use the same ordered 64 frames following the reference runner for the matched comparison. Record decoding settings, seeds, token budget, calls and runtime. A second pass over a denser video is a separate condition.
2. Within continuous shots, estimate camera motion and candidate doorway locations. Use [WildGS-SLAM](https://wildgs-slam.github.io/) on suitable calibrated sequences. Record cuts, missing intrinsics and tracking failures. Where tracking requires extra frames, report this outside the matched 64-frame comparison. Test a lightweight graph from room tags and frame-level landmark predictions first.
3. Link detections to possible instances and retain the evidence frame IDs. Keep uncertain headings and floor transitions. Do not equate missing video coverage with a closed door. In a separate audit, compare human-checked and predicted connections on exactly the same questions.
4. Parse fixed clauses, start orientation, named destination and allowed actions. Advance the traveller independently of the camera path. Rank complete sequences by the strongest supporting path. The current code uses supplied link scores and preserves source frame IDs. Keep this ranking as an ablation, since a strong visual match can still have a viable rival.
5. Precompute the direct answer on every item. The conservative rule in `evidence.py` requires a confirmed path for each plausible starting pose and a single common sequence across all paths when unknown links are admitted. Otherwise use the direct answer. Map turns to that question's option letters, preserving order and repetitions. Score all items and report overrides, fallbacks and errors relative to direct answers. The basic `route_solver.py` demo also exposes a deterministic guess for inspecting failures.

**Comparisons.** First compare direct video with full search under the conservative rule. Then isolate search by comparing [ranked full and local search](solver/README.md#matched-search-comparison) on identical estimated maps. Use the same direct fallback for both on a tie, no completion or disagreement across starting poses. Record intermediate local ties separately and report fallback rates by condition. Include text only, a compute-matched direct retry and a whole-route reranker given a fixed list of candidate paths. Track whether the correct route is absent from that list. Human annotations measure diagnostic headroom, never the main result.

**Measurement.** The [offline adapter](solver/README.md#official-route-plan-scoring) uses the [official ordered Route Plan rule](https://github.com/spatial4d-bench/spatial4d/blob/90e9049d48208c6ca1503a5575fb13e6453f4094/README.md#L189). Request the same letter format from each method and separate parsing failures from reasoning errors. Predeclare both comparisons, count wins and losses on paired questions and report a 95% paired bootstrap interval resampling homes. With too few independent homes, show raw paired counts per home and treat them as exploratory. Also report first incorrect blank, graph coverage, fallback rate and error types. Publish negative results.

**Controls.** Keep video and text fixed when comparing graph decoders. Use a separate diagnostic inspired by [Real-3DQA](https://real-3dqa.github.io/) to test a different camera view with unchanged traveller heading, a changed final doorway that reverses an earlier turn, and two interpretations with identical answers. Because Spatial4D-Bench tags rooms, first measure how often ambiguities actually occur. A deliberately ambiguous station is a mechanism test, not a diagnosis of the benchmark.

**When would full search help?** Before looking at model outputs, have annotators who cannot see the answer key mark possible links on a held-out sample. Check map disagreements and missing coverage. For each turn fixed by these maps, count the instructions between the blank and the first clause that forces the action. Compare the gain from full search on questions settled at the next landmark versus those requiring later clues. Report cases with multiple or no supported answers separately. Preserve all questions in the main score. Only use hand-checked maps for diagnosis.

**Which frames matter?** On a separate diagnostic sample, hide the views of a doorway that rule out a competing route. Compare with hiding the same number of nearby views unrelated to the route. Recompute the visual predictions in both cases. Record whether the predicted sequence changes and whether confidence falls even when the answer stays correct. The station exercise only removes link observations on a fixed map. Rerunning the visual model tests whether its behaviour actually depends on seeing that doorway.

The [paired analysis script](solver/README.md#paired-error-analysis) joins completed predictions by question ID and resamples entire homes. It checks ordered answers and counts missing predictions as failures. It does not call an external model.

## What would we learn?

* If hand-checked maps improve over estimated maps, inspect visual grounding, camera pose and doorway associations.
* If full search helps only when orientation is supplied, focus on initial heading and turns after room transitions.
* If added compute explains the difference or a one-match decoder is just as good, the proposed advantage of retaining alternatives is unsupported.

## Related evidence

* [Wang et al., Spatial4D-Bench, Tables 2 and 5](https://arxiv.org/html/2601.00092v2) report 32.83% for GPT-5 on Route Plan, the highest of eleven models tested. The human reference of 91.67% is the highest evaluator score from a sample of 1,000 questions across tasks. The Route Plan count in that sample is unspecified. For Qwen3-VL-30B-A3B the reported 64-frame and text-only scores are 12.00% and 13.67%. That single comparison motivates a visual control.
* [GraFT](https://arxiv.org/html/2609.03892v1), [CROSS](https://arxiv.org/html/2610.01999v1) and [GeoLift](https://arxiv.org/html/2610.33558v1) study map-based or geometric reasoning on other evaluations including VSI-Bench or ReVSI. Their figures are not Spatial4D-Bench scores.
* [Kollar et al.](https://dspace.mit.edu/entities/publication/de23f6ca-7f64-4d15-a8c0-497b27423325) study joint path and landmark inference. [Speaker–Follower](https://proceedings.neurips.cc/paper/2018/hash/6a81681a7af700c6385d36577ebec359-Abstract.html) reranks candidate routes. This proposal tests a specific controlled comparison on multi-room video QA.

The site links the [authors’ walkthrough](https://spatial4d-bench.github.io/spatial4d/qa_examples/navigation/1isvIBZ897c.mp4) from its original host. The video, model weights and benchmark files are not distributed here.
