# MoveLess

[Open the five-minute interactive proposal](https://jtzach.github.io/3D-pedestrian-vision/) · [Download this study](https://jtzach.github.io/3D-pedestrian-vision/moveless-study.zip)

Ioannis Tzachristas · Technical University of Munich · Research visit proposal

**Which additional view of a room reveals the smallest furniture move that improves one journey while preserving another?**

The plan, depth images and intervention tests in this study use an original synthetic room. The early experiments isolate what the evidence can establish when the geometry hypotheses are given. The proposed real-view benchmark would ask a visual system to estimate those hypotheses. The visit and collaboration are proposed.

## Run the study

Use Python 3.11 and Node.js 24 with no third-party packages. Leave Python assertions enabled. Run the following in the directory containing this README. The website itself runs by opening index.html from the repository. The download contains the experiment code and results only.

```sh
python -B verify_profiles.py --compare --diagnostics
python -B controls.py
node cart.cjs
node view-sensitivity.cjs
```

The first command compares two independent implementations on 432 journey requests, eight scene completions per request, and every pixel in 44 depth frames. The remaining commands test the shortcut, width-specific examples, extra cart and camera sensitivity. The camera test prints a detailed JSON report. Save the output in a local file if desired. To generate only the JS sweep and optional request-level data, run `node experiment.cjs --details` in a fresh copy. The optional flag writes profiles.json.

- [reading.js](reading.js) contains the synthetic scene in centimetres. The origin is at top left. Positive y goes down.
- [measure.js](measure.js) tests swept chair slides and shortest grid paths, counts turns among shortest paths, and retains tied minima. The protected baseline reaches the Manhattan lower bound in the tested cases. Longer paths cannot satisfy its distance cap. A general extension would need a resource-constrained search.
- [depth.js](depth.js) renders 96 × 64 pinhole images of opaque boxes and the room boundary. It reports axial depth in millimetres. Each camera is specified by center, look-at point and horizontal field of view.
- [experiment.cjs](experiment.cjs) exhaustively scores common minimum edits and optimal inspections over a finite hypothesis set. [readings.json](readings.json) contains the expected results and error breakdown.
- [verify_profiles.py](verify_profiles.py) independently evaluates monotone Manhattan paths and visible box faces. Use [controls.py](controls.py) to test the simpler two-corner rule and the follow-up profile pairs.
- [cart.cjs](cart.cjs) reproduces the multi-turn counterexample with a 64 cm target. [view-sensitivity.cjs](view-sensitivity.cjs) tests translated cameras, fields of view, depth tolerances and missing pixels.

## What counts as a solution

Only the chair may move. Test zero and all four axial directions in 5 cm steps up to 80 cm. Touching is allowed. Journeys occur separately. Axis-aligned square footprints translate on a four-neighbour grid. Green must become straight. Blue must retain a shortest pre-edit distance and use at most its previous number of quarter turns plus the stated allowance. Recompute this limit in each possible room. The optimum is the smallest admissible displacement.

A camera establishes an answer only if **all layouts still consistent with the returned image have a common minimum command**. Different layouts may use different paths. An accurate guess is different from establishing a minimum. A larger robust command can be feasible in all rooms. If every layout has no legal solution, that too is a definite answer.

## What the tests show

1. **Physical occlusion.** A 1.60 m booth hides the shelf at the entrance. Two images agree in all 6,144 samples while the required moves are 45 cm down versus 75 cm up. A camera beside the shelf distinguishes 5,130 samples. Lowering the booth to 78 cm changes 49 samples between rooms at the initial viewpoint.
2. **One plan with many dependent requests.** The 432 requests vary two widths, start and destination coordinates and a turn allowance. The three unknown extents are the shelf, desk wing and cabinet. The initial 27° image is identical in all eight layouts. Of 216 strict requests, 90 have matching extreme-layout answers that fail in an intermediate layout. With one extra turn, none do.
3. **Strong baselines.** Target-only fails in 900 of 3,456 cases. There are 576 blocked starts and 324 one-turn regressions at unchanged distance. A start-overlap check alone gets 3,132 right. Given complete geometry, checking the two possible one-turn routes also gets the other 324. A fixed desk view ties the best one-view coverage, 3,096 of 3,456. This is a negative result for adaptive selection on that sweep.
4. **Post-hoc hard case.** Adding a cart removes the easy one-turn diagnostic. Both original trips for Blue have two turns. In one completion the cheap slide now forces three turns at the same distance. The correct choices remain different with a 1 cm routing grid, and each nominal choice tolerates ±3 cm integer placement error along its commanded axis in its own room.
5. **Post-hoc width pair.** With Blue travelling from (475,230) to (585,435), the shelf view establishes all eight minima at 50 cm, the wing view does so at 70 cm. Widening the desk view from 42° to 43° resolves both at the center pose, with as few as two differing samples. At 50° it resolves both at all 25 translations, allowing bounded ±20 mm axial errors. The strong dependency on optics is why larger tests must control framing and actual occlusion.

The original 70 cm target example is sensitive to actuation. Its upward clearance interval is [75,80] cm. Neither 5 cm command in that interval remains valid for every ±1 cm error under a hard 80 cm cap. These are geometric diagnostics. No human mobility, physical manipulation or code-compliance assessment has been performed.

## Research direction

Build on [3D Semantic Parsing](https://openaccess.thecvf.com/content_cvpr_2016/papers/Armeni_3D_Semantic_Parsing_CVPR_2016_paper.pdf), [registered indoor observations](https://arxiv.org/abs/1702.01105), [3D Scene Graph](https://arxiv.org/abs/1910.02527) and [ReSpace](https://arxiv.org/abs/2506.02459). Compare the value of a view against [decision-region methods](https://proceedings.mlr.press/v33/javdani14.html), [active path evaluation](https://www.ijcai.org/proceedings/2018/679), [route-aware inspection](https://arxiv.org/abs/2610.29964) and simpler coverage rules. [LivingFlow](https://openreview.net/forum?id=DURKmfhUNV), [minimum displacement planning](https://hauserlab.web.illinois.edu/papers/RSS2013_MinimumConstraintDisplacement.pdf) and [CoReLIN](https://arxiv.org/abs/2602.20055) address important parts of the problem.

The site uses locally hosted DM Sans and Instrument Serif under the SIL Open Font License. Font licenses are included in the repository. The public study archive contains no real room data.
