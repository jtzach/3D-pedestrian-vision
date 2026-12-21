# Reconstructing the room in VSI-Bench 5128

[Interactive example](https://jtzach.github.io/3D-pedestrian-vision/#route-plan) · [Framework](../framework.svg) · [Map data](landmarks.json) · [Run record](observations.json)

The route begins at the stool by the radiator facing the large speakers. Fill in the three turns at the plant, rug and wicker chair, ending at the dining table. The published answer is D, left, right, left. The answer was known when developing this method. These are exploratory runs on one question.

## Method

The camera follows its own path through ARKitScenes video 47331644. At 2 Hz, SIFT feature matches and incremental structure from motion in COLMAP register 482 of 531 views. Four abrupt half-turns in the camera trajectory are corrected by continuity. RANSAC estimates the floor. Scale assumes a 1.30 m median camera height.

[Grounding DINO Tiny](https://huggingface.co/IDEA-Research/grounding-dino-tiny) searches for 13 categories at four-second intervals, including nouns from the instructions. Of 67 sampled views, 62 are registered. Multi-view triangulation and robust least squares give candidate object positions. The solver scores the stool, nearby radiator, speaker pair and plant jointly.

The first run gave back, right, left. Correcting camera poses alone gave back, right, back. Matching a speaker pair improved the initial direction, but one visible patch underestimated the rug. The revised method pools floor tracks from multiple rug detections inside the approximate room envelope. The rug bounds use the 3rd and 97th percentiles of occupied grid cells on each axis. A horizontal surface fitted to table detections estimates the destination.

| Stopping rule | Plant | Rug | Chair |
| --- | ---: | ---: | ---: |
| [First rug contact](solution.svg) | +74.5° | −106.4° | +120.8° |
| [Rug centre](centre.svg) | +74.5° | −149.5° | +163.9° |

The solver computes atan2 of the cross and dot products of successive heading vectors. Positive angles turn left. At 135° or more in magnitude it calls a reversal. The primary rule stops at first contact. The revised method recovers the three turns without hand-placed landmarks. The rectangle around the points is an estimated room extent. This calculation does not test obstacle clearance or changes over time.

## Frame removal test

Omit every fifth detection frame starting at the indicated zero-based offset. Keep all camera poses fixed. Each row uses the same scene. In the last column, reuse the full sample’s furniture matches and estimate only the rug and table surfaces again.

| Offset | Frames retained | Recompute assignments | Keep assignments |
| ---: | ---: | --- | --- |
| 0 | 53 | The inferred plant stop was already on the rug. | Left, right, left |
| 1 | 53 | No supported dining table. | Left, right, left |
| 2 | 54 | The inferred plant stop was already on the rug. | Left, right, left |
| 3 | 54 | The inferred plant stop was already on the rug. | Left, right, left |
| 4 | 54 | No supported radiator. | Left, right, left |

The full method returned no valid sequence in the five reduced runs. In two cases, a required category was absent and the assignment step failed. All five controls preserved the sequence. Reusing the original matches gives the control extra information. The differences suggest investigating object identity across views. They provide no benchmark-wide accuracy estimate.

## Media

© 2021 Apple Inc. All rights reserved. The source recording is from [ARKitScenes](https://github.com/apple-aiml-research/ARKitScenes), Baruch et al., [NeurIPS Datasets and Benchmarks 2021](https://openreview.net/forum?id=tjZjv_qh_CE), via the [VSI-Bench ARKitScenes archive](https://huggingface.co/datasets/nyu-visionx/VSI-Bench/blob/3a6a1cf9ac54c403509b15260897cc6ddc41b408/arkitscenes.zip).

For this noncommercial research presentation, we extracted four stills (`start.jpg`, `plant.jpg`, `chair.jpg`, `table.jpg`) and trimmed and concatenated three short excerpts into `room.mp4`. The montage shows selected views. The camera operator's movements need not follow the route in the question. The labels and instructions are adapted for the presentation. The new figures show estimated geometry from the video. The answer was known during development.

Apple's [dataset notice](https://github.com/apple-aiml-research/ARKitScenes#license) points to the [Apple license, reproduced here](LICENSE-ARKitScenes.txt). The presentation is independent. No endorsement is implied.

## Question and labels

The [question, answer choices and label](https://huggingface.co/datasets/nyu-visionx/VSI-Bench/blob/3a6a1cf9ac54c403509b15260897cc6ddc41b408/test.jsonl) come from [VSI-Bench](https://huggingface.co/datasets/nyu-visionx/VSI-Bench), Yang et al., [CVPR 2025](https://openaccess.thecvf.com/content/CVPR2025/html/Yang_Thinking_in_Space_How_Multimodal_Large_Language_Models_See_Remember_CVPR_2025_paper.html). The authors list [Apache License 2.0, reproduced here](LICENSE-Apache-2.0.txt).
