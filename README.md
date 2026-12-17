# MoveLess

[Open the interactive proposal](https://jtzach.github.io/3D-pedestrian-vision/) · [Read the pilot protocol](moveless-pilot/README.md) · [Download the pilot](https://jtzach.github.io/3D-pedestrian-vision/moveless-pilot.zip)

Can a vision model recommend the smallest physical change to a room that shortens one journey while keeping other routes open?

This is a research visit proposal by Ioannis Tzachristas, Technical University of Munich. The intended collaboration would extend [ReSpace](https://respace.mnbucher.com/) with object movement and visual evidence checks. The real-scene benchmark and visit are proposed.

## What runs today

- [The visual trials](volume/) compare decisions on four actual ReSpace validation layouts. Test a proposed slide in the [interactive evidence viewer](https://jtzach.github.io/3D-pedestrian-vision/#vision), inspect the original model input and compare its answer with two geometric checks. The room objects are rendered as 3D bounding volumes.

- [The synthetic challenge](challenge/) contains 1,024 worlds from four floor plans, two independent reference solvers and an [inspection policy scorer](challenge/SCORING.md). The [interactive scan experiment](https://jtzach.github.io/3D-pedestrian-vision/#pilot) compares viewpoint selection rules.

- [Four interactive scenarios](https://jtzach.github.io/3D-pedestrian-vision/#scenarios) use a finite geometric search in the browser. The objective is to minimize the number of objects moved, then the total displacement. A valid answer can be zero movement or a finding that no allowed move works.
- [The development pilot](moveless-pilot/) searches 392 blocked straight routes under two placement conditions. The 784 cases come from 18 rooms. Two solvers agree on the minimum costs. See the [expected results](moveless-pilot/expected/summary.json) and [independent checks](moveless-pilot/expected/verification.json).
- [The visual example](https://jtzach.github.io/3D-pedestrian-vision/#benchmark) uses original synthetic renders of two possible table bases to demonstrate when another camera view is useful. The measurements come from the scene model.

The early geometry pilot and visual trials use simplified geometry and artificial trips from the public [SSR-3DFRONT validation records](https://huggingface.co/datasets/gradient-spaces/SSR-3DFRONT). Source records and meshes are excluded. The learned model results apply only to the visual trials. No human access audit or crowd simulation was performed.

## Run locally

Serve the repository as static files, for example with `python -m http.server 8000 --bind 127.0.0.1`, then open `http://127.0.0.1:8000/`. No build tools or third-party scripts are needed. To check the browser search with Node, run `node test-scenarios.cjs`. For the Python experiments, follow the [reproduction guide](moveless-pilot/README.md).

The locally served typefaces are [DM Sans](fonts/dm-sans-OFL.txt) and [Instrument Serif](fonts/instrument-serif-OFL.txt), distributed under the SIL Open Font License.
