# MoveLess | When is a second view worth taking?

[Interactive cases and scan experiment](https://jtzach.github.io/3D-pedestrian-vision/#scenarios) · [Evaluation format](SCORING.md) · [Why the original pilot is easy](pilot-audit/README.md)

An indoor editor should be able to say which observation would change its recommendation. This development suite asks whether one more observation can certify the smallest rearrangement that permits **two simultaneous journeys**, with separate arrival deadlines and turn limits. It measures the information needed for a decision, assuming a known finite set of possible scenes.

This is a synthetic experiment. The 3D vision benchmark remains a research proposal. No learned model, human access audit or crowd simulator was evaluated.

## The claim to test

The camera position that best identifies the layout can differ from the position that best identifies an intervention. More importantly, can a planner choose useful views *without* knowing which solutions are correct?

For each camera position, group all compatible worlds by their predicted scan reading. A group has a certified answer if all its worlds share at least one minimum edit, including no change, or if all are infeasible. A shared feasible but unnecessarily expensive edit does not count. A shared answer may admit different route schedules in the different layouts. The decision concerns the furniture subset, not a precommitted trajectory.

The separate-route rule computes hypothetical edit sets while ignoring conflicts between travellers. It chooses the sensor that certifies the most worlds for that simpler problem, breaking ties by scan entropy and row-major order. Only then do we evaluate the sensor with the true joint solutions. Independent planning is a poor final verifier. Its chosen edit fails in 148 of 1,024 development worlds. The experiment asks if it can still help choose a sensor.

| Certified worlds with one scan | Development | Follow-up |
|---|---:|---:|
| Uniform random sensor, expectation | 379.4 | 730.1 |
| Maximum scan entropy, random ties, expectation | 779.2 | 937.9 |
| Maximum scan entropy, most favourable tie using joint answers | 820 | 976 |
| Separate-route view selection | 860 | 968 |
| Joint optimum over sensors, using all joint answers | 872 | 1,000 |
| Total worlds | 1,024 | 1,024 |

The method beats the optimistic entropy comparison in five development variants and ties it in 59. On the follow-up, it wins three, loses two and ties 59. The losses outweigh the wins by eight worlds. The advantage over random tie-breaking persists. A claim of general superiority would be premature. The two sets have different difficulty and the follow-up is exploratory.

[Full selection results and sensitivity analysis](views.json) · [Follow-up by floor plan](replication.json) · [Edit and inspection counts](results.json)

### Scan model

A fixed sensor may sit at the centre of any cell that is open in all 16 worlds before editing. The sensor returns distances to the first occupied cell along 72 evenly spaced rays, with a 3/8 angular step offset and maximum range of eight cells. Missing hits have one common code. First-hit cell index along each ray represents an exact distance at that known viewpoint. An independent implementation instead intersects the rays with unit rectangles. These are ideal 2D range readings. There is no travel cost, measurement error, image classifier or requirement to reconstruct unobserved geometry.

At a sensor, let the probability of a reading equal the fraction of the 16 worlds producing it. The information score is Shannon entropy in bits. The decision score is the total probability of readings admitting a common minimum. The joint upper bound and the favourable entropy tie-break use true answer sets. They measure capability limits under the model. The separate-route selector sees the geometry hypotheses but no joint labels.

The gallery example illustrates why these differ. In gallery-121 the most informative scan resolves two hidden bits but certifies four worlds. A view of one decisive site resolves just one bit and certifies eight. Neither scan always suffices.

## What was generated

- [Development](scenes.json) contains eight selected seeds on each of four 17 × 11 floor plans. These were curated from a search over seeds 1–380 for controls, changes of optimum, ties, edit interactions and informative inspections. Selection happened before the scan comparison. [Generator](generate.cjs)
- The [follow-up](replicate.cjs) uses four additional floor plans and all seeds 1001–1008 on each plan, with no case filtering. It tests transfer to new synthetic topologies under the same generator. Forty of its 64 variants already have a common answer before inspection. The corresponding development count is 16. The follow-up contains 448 impossible worlds and 378 needing no edit.
- Every layout has four binary facts and two uncertainty models. In one, obstacles are present or absent. In the other, each obstacle occupies one of two mutually exclusive locations. The uniform prior yields 16 worlds per model, hence 32 layouts × 2 models × 16 worlds per experiment. We count each scenario-specific sensor location separately. Distinct worlds from one base plan are highly dependent.
- Seven movable objects each permit one specified translation. Consider all 64 subsets with at most three objects. Every slide must be executable in some sequential order. Minimize the number moved, then total grid displacement. Keep all ties. No scene assets or observations from a real building are distributed.
- Each traveller moves one cell or waits each tick, stays at the goal and retains heading while waiting. The first direction is free. Reversals cost two quarter-turns. Sharing a cell or swapping along one edge is forbidden. Stepping into a vacated cell is allowed. All edits finish before travel. Every world has the same two journeys within its variant.

### Inspection policy test

This is a different experiment from the one-scan task. Each paid inspection resolves exactly one binary variable. With a fixed budget, maximize certified coverage. With no hard cap, minimize expected checks until certification. For a compatible set of worlds B, the optimal remaining cost is zero if their optimal answer sets intersect. Otherwise it is one plus the minimum, over available tests, of the average of the two child costs. All labels are deterministic. [Scoring and baselines](SCORING.md)

Two independently implemented solvers agreed on every development optimum, including ties. In 336 worlds a solution needs at least two edits. Among 2,048 unordered single-bit pairs, 511 have no shared optimum. Both sides are solvable in 191 of those pairs. The remaining 1,537 pairs test whether a model avoids unnecessary changes. The independent solver uses precedence constraints and synchronous time layers. The browser uses sequential slide search and a memoized joint search over headings.

On the development set, the best adaptive policy requires 1.256 inspections on average to certify a minimum. A fixed order chosen separately for each variant with early stopping takes 1.297. Adapting the order strictly helps in six variants. Certifying any feasible intervention or common impossibility takes just 0.904 on average.

When unknown obstacles can only be added, feasible edit sets shrink monotonically. If the empty and full completions share an optimum, its cost bounds the optimum from both sides in every intermediate world. With relocation this argument fails. Of 607 partial assignments with at least two unknowns in which the two endpoint worlds agree, 50 admit no common optimal answer. These 50 arise in seven relocation variants.

## How to reproduce

Use Node.js 24 and Python 3.11 from this directory. The independent ray cross-check uses NumPy. The Python routing checker and policy scorer use the standard library. Run with assertions enabled. Keep the two large intermediate files outside model input. The Python checker may take several minutes.

```sh
node generate.cjs
node measure.cjs joint.json
node views.cjs joint.json
node replicate.cjs follow-up.json follow-up-answers.json
python -B test_check_joint.py
python -B check_joint.py scenes.json --policy > reference.json
python -B check_views.py scenes.json joint.json --sensitivity
python -B check_views.py follow-up.json follow-up-answers.json
node verify.cjs joint.json reference.json
python -B check_joint.py follow-up.json > follow-up-check.json
node verify.cjs joint.json reference.json follow-up-answers.json follow-up-check.json
```

The Python ray checker can use the JavaScript output for both joint and separate solution sets. With a Python reference file it checks the entropy and joint bounds alone. For a new evaluation, submit inspection trees as described in [SCORING.md](SCORING.md). The public instances, sampling code and optimum generators are development resources. They should never serve as a blind leaderboard test.

## What a research visit could establish

**Primary test.** On new buildings, give each method the same initial observations, candidate camera poses and one extra RGB-D view. Predict an edit or abstain. Predefine ground truth by independent geometry, visibility and route checks. Record successful minimum edits, harmful edits, unsupported guarantees and abstentions. Compare paired outcomes against maximum information, random views, the separate-route selector and a full-geometry bound. A result would be encouraging only if the gain survives unbiased ties, scan noise and the same camera travel budget.

**Transfer.** Start from the [structured representation in ReSpace](https://arxiv.org/html/2506.02459#S4.SS3). Keep the same object asset and dimensions. Pair scenes whose visible surfaces match from the first camera while a hidden feature changes either the decision or only the reconstruction. Include decision-invariant controls and failures of the geometry hypothesis set. Use repeated scans with [ReScene4D](https://www.easteine.com/rescene4d/) to test whether pose and identity estimates remain useful over time.

**Evaluation hygiene.** Hold out entire buildings, related layouts, mirrors and repeated scans together. Keep the test key and generator seeds private, vary object order and camera labels, and include text-only and single-frame controls. Measure how often both members of a pair are correct. Estimate uncertainty by building and show per-building differences. Four templates cannot support a population claim. Test physical editability and human usefulness separately from finite-grid certificates.

**Relation to existing work.** [Javdani et al.](https://proceedings.mlr.press/v33/javdani14.html) study decisions with overlapping valid hypothesis regions. [Muguira-Iturralde et al.](https://arxiv.org/abs/2212.02671) study visibility and obstacle relocation. [Stern et al.](https://arxiv.org/abs/1906.08291) describe multi-agent conflict conventions. [LivingFlow](https://openreview.net/forum?id=DURKmfhUNV) already evaluates circulation and path quality. The proposed contribution is a paired test of which observations are necessary to certify a minimum room edit for multiple constrained journeys, and whether a less expensive planning model can help select those observations. No speedup is claimed here.
