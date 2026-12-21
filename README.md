# 4D scene understanding for pedestrian routing

**Can a model sketch a floor plan from video, use it to recover missing turns and update a route when the building changes?** A four-week research proposal by Ioannis Tzachristas, Technical University of Munich.

[Interactive station](https://jtzach.github.io/3D-pedestrian-vision/) · [Research visit proposal](Route-Plan-proposal.pdf) · [Three-minute presentation](https://jtzach.github.io/3D-pedestrian-vision/Route-Plan.mp4?v=map1) · [Path verifier and scan analysis](paths/)

![Simulated gate views, a schematic floor plan with visit-specific gate states and the shortest verified path](Scene-study.png)

## A shortcut that never existed

The 24 m path to the platform crosses two gates. Gate 1 is open only on visit A and gate 2 only on visit B. The shortest route is the 40 m bypass both times. Keeping every opening in a single map gives a false shortcut and understates the walk by 16 m.

The [station verifier](paths/) takes supplied observations on a fixed network. It returns a route supported by open passages and a bound on how much shorter the walk could be if unseen links were open. Its results agree with enumeration for all 27 configurations of the two gates and the bypass. The animation uses simulated camera views. The paired video collection and model evaluation are proposed work.

## Spatial4D-Bench Route Plan

In [Wang et al.](https://arxiv.org/html/2601.00092v2#S3.SS3), researchers at Huawei and partner universities give the model one walkthrough and incomplete directions through multiple rooms. The model must recover [every missing action in order](https://github.com/spatial4d-bench/spatial4d/blob/90e9049d48208c6ca1503a5575fb13e6453f4094/README.md#L189). GPT-5 achieved [32.83% in the original study](https://arxiv.org/html/2601.00092v2#S4.T2). In the [worked example](figure9/), a single incorrect turn at step 7 invalidates the answer.

I would first test whether an explicit floor plan helps a model complete the directions. Use the same walkthrough, question, model and scoring rule in three conditions.

1. Answer from the video alone.
2. Before seeing the question, sketch the rooms, passages and their relative directions from the video. Use this partial plan alongside the video.
3. Replace the sketch with an independently checked plan in the same format, without the route marked.

Hold the frame selection and inference budget fixed. Score the entire sequence and compare the questions each condition gets right. Check the sketches against independent annotations. An error that survives the verified plan may still reflect a mistake in localisation or how the model reads the instructions. Use only material available for evaluation and report coverage. Exclude the guided example from any blind test.

The proposed 4D extension asks which path was usable on each visit. It has a separate route and supporting evidence for each visit. Report these results separately from sequence completion.

## Connection to Gradient Spaces

[Armeni et al., 3D Scene Graph](https://openaccess.thecvf.com/content_ICCV_2019/papers/Armeni_3D_Scene_Graph_A_Structure_for_Unified_Semantics_3D_Space_ICCV_2019_paper.pdf) connects objects and rooms to camera views. [Steiner et al., ReScene4D](https://www.easteine.com/rescene4d/) associates objects across repeated 3D scans. Their [Stanford CIFE project](https://cife.stanford.edu/queryable-spatio-temporal-4d-representation-construction-progress-monitoring) proposes querying construction sites from sparse observations.

I would study how these ideas transfer to video. Can a model recognise the same passage from a different viewpoint, distinguish a moved barrier from a new passage and cite the frames that support a path? At TUM I would measure the consequences for pedestrian access and walking distance. The proposed contribution is a paired test of whether a scene representation keeps the evidence for a whole route together in time.

## Experiment

**Before the visit.** Prepare a draft, prototype and recording protocol. Fix the network, edge lengths and pedestrian profile for each site. A person may walk along unobstructed public links without moving objects, passing through a barrier or using restricted access. Record permitted actions and minimum clearance in the protocol. A closed door alone cannot establish that passage is impossible.

**Weeks 1–2.** Target ten indoor origin–destination pairs, each filmed twice with permission. Use permitted indoor corridors as a proxy for station access if necessary. Capture junctions and alternate paths without showing a complete solution by design. Keep the network constant and vary which links are usable between visits. Include unchanged routes and cases where the shortest path changes. Independently survey distances and check passage states on site. Annotate each link with its visit, time interval, identity and evidence. Keep unobserved states separate from the site record. Exclude clips with changes during capture and report exclusions. Avoid identifiable bystanders and release footage only where permitted.

**Weeks 3–4.** Freeze questions, scoring and model settings before evaluating new locations. Compare direct video answers from GPT-6.3 Astra, subject to access, with answers using the inferred plan and the verified plan. Use the same videos and withhold the confirmed passage states. For the distance experiment, fix the network and surveyed link lengths. Run the same shortest path algorithm on the predicted observations twice, first pooling all observed openings and then keeping their visit labels. Repeat with reviewed identities and then reviewed states to measure how much each correction helps.

### Controls

- **Swap one passage.** Exchange the visit assignments of the two observations of gate 2. Visit A now supports 24 m and visit B still requires 40 m. This constructed test preserves the pooled evidence. A deterministic method that discards visit labels must fail on at least one member of the pair. Use the swap on records or independently filmed matched clips. Keep the original walkthroughs intact.
- **Hide a decisive observation.** Remove all views of gate 1 in the original visit B. The evidence supports a 40 m route. Whether it is shortest remains unknown. Review surrounding frames for alternative cues.
- **Check the bounds.** For visit t let O be the observed open links and U the unknown links. With fixed nonnegative distances, the true shortest distance lies between the shortest distance on O ∪ U and that on O. A missing path has infinite length. Equal finite bounds determine the answer. An infinite lower bound proves disconnection.

### Evaluation

The primary result is per-visit shortest route accuracy on fully observed cases, accepting ties. Report the proportion of original and swapped pairs solved together. For partial observations, score whether the answer distinguishes a confirmed fallback from an uncertain optimum. Ask for the visit and supporting frames for every link.

Report false openings among recommended routes, answer coverage over all trials and absolute detour error in metres for finite predictions with a finite reference. A detour is the excess over the all-open shortest distance. Count disconnections, abstentions, unsupported claims and invalid responses separately. Group results by location. This small pilot cannot establish general benchmark rankings or infer events between visits.

## Evidence and materials

The [scan analysis](paths/#how-often-do-door-annotations-change-across-scans) covers 1,556 training scan pairs from 3RScan with 3DSSG labels. Of 394 pairs with comparable doors, 96 contain at least one changed door state. Only two show opposite changes, both from a single environment. These are annotation counts. The scans do not establish that the doors lie on one path. An [earlier analysis](study/) explores other repeated object relations.

The [Spatial4D-Bench example](figure9/) recovers a turn in one real walkthrough from selected landmarks. The [other spatial examples](https://jtzach.github.io/3D-pedestrian-vision/examples.html) and [six benchmark references](BENCHMARKS.md) provide additional context.

[Silent film](https://jtzach.github.io/3D-pedestrian-vision/Route-Plan-silent.mp4?v=map1) · [Script](route-script.txt) · [Subtitles](route.srt)

The adapted Spatial4D-Bench video and annotated frames from RoomTour3D are attributed in [the credits](figure9/#credits). The presentations are distributed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The voice was synthesized locally with Kokoro. Select **Play silently** to narrate the presentation yourself.
