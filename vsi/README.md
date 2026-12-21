# Walkthrough credits and changes

The worked example uses **VSI-Bench question 5128** and ARKitScenes video `47331644.mp4`. Its three missing turns are left, right, left (option D). This is the published reference answer.

## Media

© 2021 Apple Inc. All rights reserved. The source recording is from [ARKitScenes](https://github.com/apple-aiml-research/ARKitScenes), Baruch et al., [NeurIPS Datasets and Benchmarks 2021](https://openreview.net/forum?id=tjZjv_qh_CE), via the [VSI-Bench ARKitScenes archive](https://huggingface.co/datasets/nyu-visionx/VSI-Bench/blob/3a6a1cf9ac54c403509b15260897cc6ddc41b408/arkitscenes.zip).

For this noncommercial research presentation, we extracted four stills (`start.jpg`, `plant.jpg`, `chair.jpg`, `table.jpg`) and trimmed and concatenated three short excerpts into `room.mp4`. The montage shows selected views. The camera operator's movements need not follow the route in the question. The labels and instructions are adapted for the presentation. The plan is an illustration based on the answer.

Apple's [dataset notice](https://github.com/apple-aiml-research/ARKitScenes#license) points to the [Apple license, reproduced here](LICENSE-ARKitScenes.txt). The presentation is independent. No endorsement is implied.

## Question and labels

The [question, answer choices and label](https://huggingface.co/datasets/nyu-visionx/VSI-Bench/blob/3a6a1cf9ac54c403509b15260897cc6ddc41b408/test.jsonl) come from [VSI-Bench](https://huggingface.co/datasets/nyu-visionx/VSI-Bench), Yang et al., [CVPR 2025](https://openaccess.thecvf.com/content/CVPR2025/html/Yang_Thinking_in_Space_How_Multimodal_Large_Language_Models_See_Remember_CVPR_2025_paper.html). The authors list [Apache License 2.0, reproduced here](LICENSE-Apache-2.0.txt). The filtered comparison follows [Brown et al., COLM 2026](https://proceedings.colm.cc/paper_files/paper/2026/hash/d58e9f7de6fa20132692a15090f937aa-Abstract-Conference.html).

[Benchmark sources and counts](../BENCHMARKS.md)
