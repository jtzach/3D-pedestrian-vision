# Which turns are missing?

The [proposal](https://jtzach.github.io/3D-pedestrian-vision/) asks whether drawing a partial floor plan helps a model complete directions from a video. **VSI-Bench Route Planning** is the primary test. Every comparison uses the same frames, question and choices. A route earns one point only if the chosen option supplies every missing turn in order.

## VSI-Bench

[Yang et al., CVPR 2025](https://openaccess.thecvf.com/content/CVPR2025/html/Yang_Thinking_in_Space_How_Multimodal_Large_Language_Models_See_Remember_CVPR_2025_paper.html) give a starting landmark, a facing direction and a sequence of instructions with gaps. In [example 5128](vsi/README.md), the traveller starts at a stool facing the speakers and heads for a dining table. The reference answer is **D · left, right, left**. The sketch illustrates the answer. It is excluded from model inputs.

We matched all 194 route questions to distinct local videos. The [filtered subset](https://huggingface.co/datasets/nyu-visionx/VSI-Bench#why-vsi-bench-debiased) retains 114 of these questions after a manual screen for nonvisual shortcuts. It uses the same exact-choice score.

| Question set | One gap | Two | Three | Four | Routes | Missing turns |
|---|---:|---:|---:|---:|---:|---:|
| Full | 76 | 80 | 33 | 5 | **194** | 355 |
| Filtered | 30 | 46 | 33 | 5 | **114** | 241 |

The filter retains every question with three or four gaps and drops 46 of the 76 single-gap questions. We would report accuracy by gap count as well as overall, since the mix changes.

| Video source | Full | Filtered |
|---|---:|---:|
| ARKitScenes | 104 | 51 |
| ScanNet | 64 | 41 |
| ScanNet++ | 26 | 22 |

**Reproduction.** Select `question_type == "route_planning"` in the [pinned questions](https://huggingface.co/datasets/nyu-visionx/VSI-Bench/blob/3a6a1cf9ac54c403509b15260897cc6ddc41b408/test.jsonl). Count numbered gaps with the pattern in [split.py](study/split.py), group by `dataset`, and match the [retained rows](https://huggingface.co/datasets/nyu-visionx/VSI-Bench/blob/3a6a1cf9ac54c403509b15260897cc6ddc41b408/test_debiased.parquet) by `id`. The [filtering study](https://proceedings.colm.cc/paper_files/paper/2026/hash/d58e9f7de6fa20132692a15090f937aa-Abstract-Conference.html) describes its limitations.

The earlier [exploratory split](study/split.json) reserved 20 development questions, including the ten pilot questions, leaving 174 comparisons (103 filtered). Run `python study/split.py path/to/test.jsonl` from the repository root to reproduce it. This was our own split. Earlier work used these videos, so a new comparison on all 194 is a re-evaluation.

## Related tests

| Benchmark | Question and scoring | What it tests here |
|---|---|---|
| [Spatial4D-Bench](https://arxiv.org/pdf/2601.00092#page=14) · Route Plan | Fill missing actions across rooms, including turns and stairs. The [scorer](https://github.com/spatial4d-bench/spatial4d/blob/90e9049d48208c6ca1503a5575fb13e6453f4094/spatial4d/rules.py#L732-L735) compares the full ordered sequence. | Can the model keep its heading through a longer route? |
| [Clinical3D-Bench](https://arxiv.org/html/2611.32094v1) · Route Plan | Pick the missing turns on the shortest walkable route in a simulated hospital. One of four options is correct. | Do obstacles change the turns required? |
| [VideoVera-Bench](https://arxiv.org/html/2611.39100v1) · Landmark Route Planning | Complete the turns between landmarks in 125 ARKitScenes examples. It scores the choice and also checks ordered intermediate steps. | Where did the first error occur? The [authors](https://yiling-ma.github.io/VideoVera-website/) plan to release data after review. |
| [LongSpace-Bench](https://aclanthology.org/2026.emnlp-main.227.pdf#page=18) · Route Planning | Select a path through a sequence of areas. The [293 planning questions](https://aclanthology.org/2026.emnlp-main.227.pdf#page=12) use multiple-choice accuracy. | Can the model connect rooms across long tours? Route Recall asks what the camera actually passed. |
| [VAEX-Bench](https://arxiv.org/html/2603.13091v1) · Route Plan and Simulation | Choose a local turn sequence or, separately, a statement about the global layout. Each has 30 questions over ten rendered tours. Accuracy@5 averages five independent answers per question. | Does local accuracy carry over to whole-building layout? |
| [SpatialBench](https://arxiv.org/pdf/2511.21471#page=26) · Route Plan | A street scene asks for the robot's next missing turn. [Multiple-choice accuracy](https://arxiv.org/html/2511.21471v1) uses exact option matches. | Can the model separate the robot’s heading from the camera’s? |

## Clinical3D-Bench and changing passages

We checked the [released questions](https://huggingface.co/datasets/clinicalspace/Clinical3D-Bench/blob/2f0231a5c7ac3fc2d616ba58d4c3f0fd1aca70e0/questions.jsonl) by `subtask`, counting distinct `clip`, `layout` and `pair_key` values. The [published Route score](https://huggingface.co/datasets/clinicalspace/Clinical3D-Bench) pools **314** missing-turn questions with **66** nearest-goal questions.

The 314 `route_plan` questions cover 142 clips and 129 layouts. Each has a unique `pair_key`. To test how the answer to the same turn question changes between visits, we would need to construct and verify matched questions.

The separate **Passability** tasks already include examples where the same question has different answers across states. The table shows two annotated examples from the release.

| Subtask and layout | Question, paraphrased | Answer by state |
|---|---|---|
| `route_passable` · `corridor_param_002` | Can a 1 m wide transport bed follow the marked line with 2 cm clearance? | A and B yes, C no |
| `passage_width` · `ward_multi_param_006` | Is there a route at least 0.9 m wide for a crash cart to reach the monitor? | A and B yes, E no |

These labels describe simulated layouts. The proposed recordings would test matched turns across visits to real spaces.

## Historical six-benchmark table

<details>
<summary>Published results and references from the 21 December 2026 comparison</summary>

The [six-benchmark table](https://jtzach.github.io/3D-pedestrian-vision/#routes) uses OpenAlex citations for the introducing papers at the time of the comparison. The first four rows measure question answering. The final two measure navigation success. These published results use different inputs and protocols and include preprints.

| Benchmark | Introducing paper | Citations | Model or system | Reported result |
|---|---|---:|---|---|
| [VSI-Bench](https://huggingface.co/datasets/nyu-visionx/VSI-Bench) | [CVPR 2025](https://openaccess.thecvf.com/content/CVPR2025/html/Yang_Thinking_in_Space_How_Multimodal_Large_Language_Models_See_Remember_CVPR_2025_paper.html) | [1,198](https://openalex.org/W4413144646) | Gemini 3.8 Flash + reconstructed 3D object list | [91.8% route accuracy](https://arxiv.org/html/2611.38360v1#S4.T2) |
| [VSI-Bench-Debiased](https://huggingface.co/datasets/nyu-visionx/VSI-Bench#why-vsi-bench-debiased) | [COLM 2026](https://proceedings.colm.cc/paper_files/paper/2026/hash/d58e9f7de6fa20132692a15090f937aa-Abstract-Conference.html) | [49](https://openalex.org/W4416027189) | Gemini 3.8 Flash + VideoCoS, BVB encoded by GPT-6.1 Terra | [80.7% route accuracy](https://arxiv.org/html/2611.35375v1#A3.T10) |
| [Spatial4D-Bench](https://spatial4d-bench.github.io/spatial4d/) | [arXiv 2026](https://arxiv.org/abs/2601.00092) | [9](https://openalex.org/W7119064031) | GPT-5 | [32.83% route plan exact match](https://arxiv.org/html/2601.00092v2#S4.T2) |
| [LongSpace-Bench](https://aclanthology.org/2026.emnlp-main.227/) | [EMNLP 2026](https://aclanthology.org/2026.emnlp-main.227/) | [6](https://openalex.org/W7163648946) | Gemini 3 Pro | [58.7% route planning accuracy](https://arxiv.org/pdf/2606.05677#page=7) |
| [R2R-CE](https://jacobkrantz.github.io/vlnce/data) | [ECCV 2020](https://doi.org/10.1007/978-3-030-58604-1_7) | [916](https://openalex.org/W3014266552) | TERN + GPT-6.1 Sol | [87.8% navigation success](https://arxiv.org/pdf/2612.18284#page=6) |
| [RxR (evaluated as RxR-CE)](https://github.com/google-research-datasets/RxR) | [EMNLP 2020](https://aclanthology.org/2020.emnlp-main.356/) | [782](https://openalex.org/W3100923070) | TERN + GPT-6.1 Sol | [93.9% navigation success](https://arxiv.org/pdf/2612.18284#page=6) |

### Reading the scores

- [VSI-Bench, Table 2](https://arxiv.org/html/2611.38360v1#S4.T2) reports 79.9% from video and 91.8% with reconstructed object positions. The model saw 32 frames while [reconstruction](https://arxiv.org/html/2611.38360v1#S3) could use up to 106.
- [VideoCoS, Table 10](https://arxiv.org/html/2611.35375v1#A3.T10) reports 59.6% for video alone and 80.7% for the listed system on filtered routes.
- [Spatial4D-Bench](https://arxiv.org/pdf/2601.00092#page=6) lists 1,000 Route Plan questions. The 32.83% figure is the authors’ [GPT-5 result](https://arxiv.org/html/2601.00092v2#S4.T2). Access to the full evaluation data remains unverified.
- [LongSpace-Bench, Table 2](https://arxiv.org/pdf/2606.05677#page=7) reports 58.7% for Gemini 3 Pro on Route Planning. The [appendix](https://arxiv.org/pdf/2606.05677#page=12) separates planning and recall.
- [TERN](https://arxiv.org/pdf/2612.18284#page=6) measures whether the agent stops within three metres of the goal on unseen validation scenes. It uses RGB views, depth, pose and a simulator navigation mesh. [R2R-CE](https://jacobkrantz.github.io/vlnce/data) has 1,839 validation episodes in 11 unseen scenes. The [English RxR-CE evaluation](https://arxiv.org/pdf/2612.18284#page=15) uses 3,570 episodes. [Matterport3D access](https://niessner.github.io/Matterport/) is separate.

### Related work at Gradient Spaces Lab

The [lab publications](https://gradientspaces.stanford.edu/research) below are related by method. We have not established direct use of these six tasks in the [Armeni](https://ir0.github.io/#publications) and [Steiner](https://www.easteine.com/) papers reviewed.

* **VSI-Bench.** [GraphWrit3R](https://arxiv.org/abs/2609.31595) · 3D scene relations.
* **VSI-Bench-Debiased.** [Real-3DQA](https://real-3dqa.github.io/) · Language controls.
* **Spatial4D-Bench.** [HouseTour](https://house-tour.github.io/) · Indoor camera poses.
* **LongSpace-Bench.** [CoPE-VideoLM](https://microsoft.github.io/CoPE/) · Long videos.
* **R2R-CE.** [MAP-ADAPT](https://map-adapt.github.io/) · Semantic mapping.
* **RxR.** [Where am I?](https://whereami-langloc.github.io/) · Scene retrieval.

[Armeni et al., 3D Scene Graph](https://openaccess.thecvf.com/content_ICCV_2019/papers/Armeni_3D_Scene_Graph_A_Structure_for_Unified_Semantics_3D_Space_ICCV_2019_paper.pdf) links objects, rooms and camera views. [Steiner et al., ReScene4D](https://www.easteine.com/rescene4d/) tracks instance identity across 3D scans. The [synthetic station](paths/) illustrates how pooling observations from separate visits can invent a shortcut.

</details>
