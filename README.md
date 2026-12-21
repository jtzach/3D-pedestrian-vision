# Can a floor plan prevent a wrong turn?

Research visit proposal by Ioannis Tzachristas, Technical University of Munich.

[Try the route](https://jtzach.github.io/3D-pedestrian-vision/#route-plan) · [Two-page proposal](Route-Plan-proposal.pdf) · [Three-minute presentation](https://jtzach.github.io/3D-pedestrian-vision/Route-Plan.mp4?v=vsi1) · [Visual guide](Benchmark-guide.png) · [Benchmark sources](BENCHMARKS.md)

## VSI-Bench Route Plan

In [question 5128](vsi/), start at the stool by the radiator facing the large speakers. Walk to the plant, then via the rug and the wicker chair to the dining table. The answer is **D, left → right → left**. Option C misses only the last turn. The whole sequence must match for credit.

![Video frames, a schematic room layout and the three missing turns](Scene-study.png)

The three excerpts show the room from different viewpoints. The path in the instructions can differ from the path taken by the camera. The illustrative plan follows the reference answer and is excluded from model inputs. Inferring a partial plan from video is proposed research.

## Experiment

**Hypothesis.** A partial plan will help most when a model has to update its heading several times. The 194 released route questions cover 194 videos. Of these, 76 have one missing turn, 80 have two and 38 have at least three. The 114 questions in VSI-Bench-Debiased are a filtered subset with a different mix of route lengths. [Counts and reproduction](BENCHMARKS.md)

Compare the same model on the same frames, question and options under three conditions. Use separate sessions with a fixed frame selection and total inference budget.

1. Answer directly from the video.
2. Before seeing the question, sketch the observed landmarks and their relative directions. Use this partial plan alongside the video.
3. On a reviewed subset, supply a plan checked from the same frames by a reviewer who has not seen the question, route or answer. Record any positions the reviewer cannot resolve.

Report the change in whole-question accuracy on matched items. Count both fixes and new mistakes. Break down the results by number of missing turns, video source and membership in the filtered subset. Compare all three methods on the same reviewed subset. Count invalid responses separately and include them in the denominator. The first wrong turn is a diagnostic only. On reviewed plans, correct one landmark or heading at a time and examine which answers change.

Earlier exploratory runs used these videos, including a ten-question pilot. Report a new comparison on the released questions as a re-evaluation. Reserve newly recorded scenes for a fresh test.

## 4D extension at Gradient Spaces

[Armeni et al., 3D Scene Graph](https://openaccess.thecvf.com/content_ICCV_2019/papers/Armeni_3D_Scene_Graph_A_Structure_for_Unified_Semantics_3D_Space_ICCV_2019_paper.pdf) connects objects and rooms to camera views. [Steiner et al., ReScene4D](https://www.easteine.com/rescene4d/) associates objects across repeated 3D scans. Their [Stanford CIFE project](https://cife.stanford.edu/queryable-spatio-temporal-4d-representation-construction-progress-monitoring) proposes querying construction sites from sparse observations.

For each new pair of visits, repeat the same question about a movable destination, then repeat a control question about a fixed one. At the [illustrated junction](https://jtzach.github.io/3D-pedestrian-vision/#armeni), the temporary desk changes sides while the lift stays put. Score both visits together. A model that changes every answer fails on the fixed destination. One that never changes its answer fails on the moving destination.

**Before arrival.** Prepare a draft and a prototype. Freeze the protocol and seek site permission.

**Weeks 1–2.** Review plans without the answer labels. Film up to ten indoor routes twice at permitted sites and independently verify the turns. Avoid identifiable bystanders, exclude changes during a recording and share footage only with permission.

**Weeks 3–4.** Run the comparisons, inspect errors with the group and prepare a reproducible evaluation and revised manuscript.

## Secondary transport example

In the [simulated station](https://jtzach.github.io/3D-pedestrian-vision/#station), the 24 m route crosses two gates. Gate 1 opens only on visit A and gate 2 only on visit B. The shortest route is the 40 m bypass both times. Mixing visits understates the walk by 16 m.

The [station verifier](paths/) takes supplied observations on a fixed network. It agrees with enumeration for all 27 combinations of gate and bypass states. A separate experiment would use independently measured link lengths to connect visual errors to pedestrian detours.

### Controls

- **Swap one passage.** Exchange the visit assignments of the two observations of gate 2. Visit A now supports 24 m and visit B still requires 40 m. This constructed test preserves the pooled evidence. A deterministic method that discards visit labels must fail on at least one member of the pair. Use the swap on records or independently filmed matched clips. Keep the original walkthroughs intact.
- **Hide a decisive observation.** Remove all views of gate 1 in the original visit B. The evidence supports a 40 m route. Whether it is shortest remains unknown. Review surrounding frames for alternative cues.
- **Check the bounds.** For visit t let O be the observed open links and U the unknown links. With fixed nonnegative distances, the true shortest distance lies between the shortest distance on O ∪ U and that on O. A missing path has infinite length. Equal finite bounds determine the answer. An infinite lower bound proves disconnection.

### Evaluation

For the station, measure per-visit shortest route accuracy on fully observed cases, accepting ties. Report the proportion of original and swapped pairs solved together. For partial observations, score whether the answer distinguishes a confirmed fallback from an uncertain optimum. Ask for the visit and supporting frames for every link.

Report false openings among recommended routes, answer coverage over all trials and absolute detour error in metres for finite predictions with a finite reference. A detour is the excess over the all-open shortest distance. Count disconnections, abstentions, unsupported claims and invalid responses separately. Group results by location. This small pilot cannot establish general benchmark rankings or infer events between visits.

## Evidence and materials

The [scan analysis](paths/#how-often-do-door-annotations-change-across-scans) covers 1,556 training scan pairs from 3RScan with 3DSSG labels. Of 394 pairs with comparable doors, 96 contain at least one changed door state. Only two show opposite changes, both from a single environment. These are annotation counts. The scans do not establish that the doors lie on one path. An [earlier analysis](study/) explores other repeated object relations.

The [Spatial4D-Bench example](figure9/) recovers a turn in one real walkthrough from selected landmarks. The [other spatial examples](https://jtzach.github.io/3D-pedestrian-vision/examples.html) and [benchmark guide](BENCHMARKS.md) provide additional context.

[Silent film](https://jtzach.github.io/3D-pedestrian-vision/Route-Plan-silent.mp4?v=vsi1) · [Script](route-script.txt) · [Subtitles](route.srt)

The main video uses [adapted VSI-Bench question 5128 and ARKitScenes clips](vsi/) with the [Apple notice](vsi/LICENSE-ARKitScenes.txt) and [Apache 2.0 license](vsi/LICENSE-Apache-2.0.txt). The separate Spatial4D-Bench excerpt is credited [here](figure9/#credits). The English voice was synthesized locally with Kokoro. Select **Play silently** to narrate the presentation yourself.
