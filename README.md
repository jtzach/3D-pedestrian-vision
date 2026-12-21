# Doorway geometry for indoor route planning

**Does knowing which rooms connect improve a model's route choice beyond knowing where objects are?** I propose to test GPT-6.3 Astra on [VSI-Bench](https://huggingface.co/datasets/nyu-visionx/VSI-Bench) with a fixed input budget. The main comparison adds evidence about the orientation and identity of doorways to a reconstructed 3D object list. This is a research proposal. The paired evaluation has yet to run.

[Study design](https://jtzach.github.io/3D-pedestrian-vision/#architecture) · [Benchmark sources](BENCHMARKS.md) · [Proposed split](study/split.json) · [One-page proposal](Route-Plan-proposal.pdf)

![Graphical abstract showing two video frames, two oriented doorways and the rule for revising a route](Doorway-study.png)

## Worked example from Spatial4D-Bench

[Wang et al.](https://arxiv.org/html/2601.00092v2#S4.T2) report 32.83% Route Plan accuracy for GPT-5. In their [Figure 9](https://arxiv.org/html/2601.00092v2#S4.F9), GPT-5 turns right at step 7 after a right at step 6. The bedroom requires a left to restore the previous heading.

The [worked example](figure9/) uses the real walkthrough. An independent model session selected two frames and marked four edges. With those measurements and the specified landmarks, a geometric solver recovers **left, then right**. The design used a known example. **Full benchmark performance remains unmeasured.**

[Read the proposal](https://jtzach.github.io/3D-pedestrian-vision/) · [Supplementary examples](https://jtzach.github.io/3D-pedestrian-vision/examples.html)

**Three-minute demo** · [Narrated video](https://jtzach.github.io/3D-pedestrian-vision/Route-Plan.mp4) · [Silent video](https://jtzach.github.io/3D-pedestrian-vision/Route-Plan-silent.mp4) · [Timed script](route-script.txt) · [Captions](route.srt)

Select **Play silently** in Materials for a muted rehearsal with captions. The English narration uses a synthetic voice generated locally with Kokoro-82M. Both movies include the original home, marked frames and a schematic explanation. The [adapted demos and footage](figure9/#credits) are available under CC BY-SA 4.0.

## Reproduce the station example

The 3D test links simulated camera observations to a supplied station graph. It assumes known camera intrinsics, a shared coordinate frame and scale, preprocessed instructions and discrete headings. Inferring the graph from a real walkthrough remains an open problem.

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

<a name="experiment"></a>

## Experiment

**Hypothesis.** Under the same 32-frame budget, identifying which rooms each observed passage connects and how it is oriented can improve complete route selection over a reconstructed list of objects. A useful system should document the image evidence behind a change and preserve the original answer when the geometry is inconclusive.

[Prior work](https://arxiv.org/html/2611.38360v1#S4.T2) already achieves 91.8% with Gemini 3.8 Flash and an object list. This result leaves little room for gains under that protocol. It also motivates counting new mistakes, documenting cases where the extra representation is harmful and investigating robustness with fewer reconstruction frames.

### Comparison

Use the [proposed split](study/split.json) of the 194 available VSI-Bench Route Planning questions. Develop on 20 including the ten prior pilot cases. Freeze all prompts, scene-processing settings, confidence thresholds and exclusions before running on the remaining 174 routes. This is an exploratory test on previously accessed public data. Use the same model version, question, official options and uniformly selected 32 RGB frames for each paired item. All map construction uses only those frames. Store sampled indices and input hashes. Record the model and inference settings and report extra processing time separately.

| Method | Input and decision |
| --- | --- |
| A · Direct | Ask GPT-6.3 Astra to choose a single route option from the video and instructions. |
| B · Object list | Add estimated object names, positions and extents in a common coordinate system. Ask for the same answer format. |
| C · Doorway evidence | Keep B's list and candidate answer. Build room links with orientations, frame IDs and uncertainty. Change B only if all supported completions agree on a single listed option and every plausible initial pose admits a supported route. |

**Primary contrast.** C versus B isolates the effect of adding doorway reasoning to a fixed object list. Also report A versus B and A versus C descriptively. A separate [GeoLift-style](https://arxiv.org/pdf/2610.33558#page=7) baseline would use a grid and A* between successive landmarks where geometry is usable. Report that baseline's coverage and score on the identical eligible examples. If the published implementation is unavailable, identify the baseline as an adaptation.

**Evidence.** Build a pose-aligned object list from the 32 images. Associate repeated observations of a doorway using two jambs, the wall orientation and surrounding objects. Store alternative matches when association is uncertain. Link the two sides only when views support adjacency. Distinguish an unseen opening from a confirmed wall. Follow each candidate action sequence in the traveller's reference frame. Retain the list-based answer when no path can be verified, a pose lacks a supported path, the reconstruction fails or alternatives disagree. The [guided geometry solver](figure9/) and [station search](solver/) demonstrate parts of this design. Automatic association across arbitrary videos remains to be built.

**Scoring.** Use exact option accuracy, one point per full route. Count absent or invalid final answers as failures. The primary change in percentage points is 100 × (corrections − new errors) / 174. Resample scene-level pairs for a 95% bootstrap interval and report the two discordant counts, number of revisions, fallback rate and error categories. An interval spanning zero is inconclusive. The [existing paired utilities](solver/README.md#paired-error-analysis) support auditing prediction IDs and scene-level resampling. Use the VSI-Bench option key rather than Spatial4D's multiple-letter format.

**Controls.** Use a text-only baseline. Compare removing views of the decisive doorway with removing the same number of unrelated views, rebuilding the list and links from the remaining frames in each condition. Preselect relevant views independently of predictions. Compare single-match and multiple-match search at equal input budgets. Re-run failures using hand-checked links to isolate visual association errors. Report the 103 comparison routes also in the debiased subset as a nested sensitivity analysis. For the 86 comparison questions that mention doors, distinguish a door used as a landmark from a door the traveller must cross.

### Proposed four-week visit

* **Before arrival.** Prepare an initial paper draft and a working pipeline for the development set.
* **Week 1.** With two reviewers, label room connections and visibility on pilot cases. Check room and camera conventions against the group's scene representations.
* **Week 2.** Build and compare the three methods and the geometric reference. Test failure and fallback behavior.
* **Week 3.** Freeze the study and collect paired answers on the remaining questions.
* **Week 4.** Audit revisions and the first incorrect action. Report evidence for or against the hypothesis. Prepare public code and permitted annotations.

## What would we learn?

* If hand-checked maps improve over estimated maps, inspect visual grounding, camera pose and doorway associations.
* If full search helps only when orientation is supplied, focus on initial heading and turns after room transitions.
* If added compute explains the difference or a one-match decoder is just as good, the proposed advantage of retaining alternatives is unsupported.

## Optional 4D check outside the benchmark

Can a map suggest a route that was never available during either visit? Suppose the exit requires crossing two gates in sequence. Only the first gate is passable on visit one, and only the second on visit two. A map that pools every observed open passage could suggest crossing both.

[Emily Steiner](https://www.easteine.com/) and colleagues match objects across scans in [ReScene4D](https://www.easteine.com/rescene4d/). A possible collaboration with her could explore how to track the same doorway while recording separately whether a pedestrian could pass through it on each visit.

If suitable data and permissions are available, I propose **10 pairs of observations**, each showing the same space at two different times. Manually verify doorway identities and passage states at both times, flagging unobserved states as unknown. Compare a pooled map with maps that keep passage states separate by visit. For each method, count routes that were verifiably infeasible on both visits and report uncertain cases separately. The interactive two-gate simulation illustrates the mechanism. This optional study is independent of the VSI-Bench comparison.

## Related evidence

* [Wang et al., Spatial4D-Bench, Table 5](https://arxiv.org/html/2601.00092v2) report 12.00% for Qwen3-VL-30B-A3B with 64 frames and 13.67% with text alone. This comparison motivates the visual control.
* [GraFT](https://arxiv.org/html/2609.03892v1), [CROSS](https://arxiv.org/html/2610.01999v1) and [GeoLift](https://arxiv.org/html/2610.33558v1) study map-based or geometric reasoning on other evaluations including VSI-Bench or ReVSI. Their figures are not Spatial4D-Bench scores.
* [Kollar et al.](https://dspace.mit.edu/entities/publication/de23f6ca-7f64-4d15-a8c0-497b27423325) study joint path and landmark inference. [Speaker–Follower](https://proceedings.neurips.cc/paper/2018/hash/6a81681a7af700c6385d36577ebec359-Abstract.html) reranks candidate routes. This proposal tests a specific controlled comparison on multi-room video QA.

The site links the [authors’ walkthrough](https://spatial4d-bench.github.io/spatial4d/qa_examples/navigation/1isvIBZ897c.mp4) from its original host. The separate [Figure 9 excerpt](figure9/#credits) is distributed with attribution. Model weights and the full benchmark files are excluded.
