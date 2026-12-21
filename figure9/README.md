# Recovering step 7 from the Figure 9 home

[Watch the case](https://jtzach.github.io/3D-pedestrian-vision/Route-Plan.mp4?v=map1#t=115.120,140.333) · [See the evidence controls](https://jtzach.github.io/3D-pedestrian-vision/#step7) · [Source walkthrough](https://spatial4d-bench.github.io/spatial4d/qa_examples/navigation/0qw2HOHjiyU.mp4#t=31,42)

**The guided solver returns left at step 7 and right at step 11.** Both match [Wang et al., Figure 9](https://arxiv.org/html/2601.00092v2#S4.F9). GPT-5 chose right twice. The important distinction is between where a door appears on screen and the direction you must face to enter it.

This is a retrospective case study. The designer knew the published solution, chose which surfaces to compare and supplied the interpretation of the instructions. A GPT-6.3 Astra session with no question, answer key or prior conversation searched the walkthrough for those surfaces. It chose frames 413 and 469 and [marked four line segments](landmarks.json). The [Python solver](../solver/doorway.py) receives the measurements and the given turn at step 6. It never reads a reference answer. Generalizing landmark selection, camera calibration and scene connectivity to new homes remains open.

## What changes the answer?

| Observation | Geometric constraint | Surviving pairs |
|---|---|---|
| Both interior passages are on the same level | Exclude the two stair actions from each blank | 9 |
| [34.42 s](413.png) · Glass door and bedroom entrance | Their estimated headings differ by −1.4°. Step 6 adds +90°, so step 7 requires roughly −91° | 3 |
| [39.08 s](469.png) · Picture over the bed and bathroom entrance | Approaching the lamp on the headboard wall, the bathroom is approximately +96° away | 1 |

A positive angle means clockwise. With the kitchen cue hidden, the first turn can be left, right or a half turn. The bathroom cue resolves only the last turn. Changing step 6 to left, with the original measurements held fixed, changes the output to right, right. This is a counterfactual heading check. It makes no claim that the altered path is traversable. The numerical test drops a measured constraint without rerunning the vision model.

## From edges to angles

The level-camera approximation uses a focal length of 320 pixels and a principal point of (320, 180) on the 640 × 360 footage. These are assumptions. Each marked line lies physically horizontal above eye level. For a line of image slope $m$ passing through $(x_1,y_1)$, a point at height $H$ above the camera satisfies $x=c_x+fX/Z$ and $y=c_y-fH/Z$. Substitution gives a horizontal wall normal proportional to

$$(-fm,\; c_y-y_1-m(c_x-x_1)).$$

Use the direction from the observer into the wall. Apply `atan2` to those two components and subtract the two wall headings **within the same frame**. Repeat in the second view. There is no need to compare absolute camera headings across frames. The solver retains each action within 35° of the predicted turn and abstains if the resulting pair is ambiguous or inconsistent. The 35° tolerance is a design choice.

This assumes straight approaches perpendicular to each wall, approximate alignment of the picture with the wall, a shared floor and quarter-turn instructions. The camera can look diagonally while the traveller follows a different heading. This small solver checks orientation only. It does not derive metric paths, certify clearances or prove that later cues disambiguate earlier turns. The [station example](../solver/) tests that last idea separately.

The first annotation returns the same pair on all 35 combinations of seven focal lengths (240–480 pixels in steps of 40) and five horizon heights (160–200 pixels in steps of 10). A [second session](replication.json) marked edges on two coordinator-selected neighboring frames. It returns the same pair at the nominal setting and on 31 of 35 combinations, with four abstentions. These are sensitivity checks on a single known home. A fixed 64-frame sample of the same video omits all four views used for measurement.

## Reproduce the result

From the repository root, use Python 3.8 or newer. The heading solver and tests require only the standard library.

```sh
python solver/doorway.py
python solver/doorway.py figure9/replication.json
python solver/doorway.py --export figure9/trace.js
python -m unittest discover -s solver
```

The browser reads the exported trace and filters the candidate pairs as the cue switches change. The diagram depicts headings schematically. It is not a measured floor plan.

## Identifying the clip

The public site pairs this video with an office-to-bathroom question. The figure asks a different question about the same home. For each of the nine views in the figure, we independently located the best grayscale image match in each of the [three public videos](https://github.com/spatial4d-bench/spatial4d/blob/0f2ec818e01ae22918538df2a07aa83f45456605/index.html#L2211-L2257). The highest correlations for all nine occurred in `0qw2HOHjiyU`, in chronological order. They range from 0.822 to 0.934. The other clips peak below 0.612. Correlation measures similarity, not confidence.

The [table](match_table.csv) and [manifest](match_manifest.json) record frame numbers, scores, file hashes, URLs and processing settings. To repeat the match, install PyMuPDF, NumPy and OpenCV, obtain the [v2 paper source](https://arxiv.org/src/2601.00092v2) and the three files named in the manifest, then run the following command. This step regenerates the table and manifest.

```sh
python figure9/match_fig9.py source.tar path/to/videos
```

## Credits

The [walkthrough](https://spatial4d-bench.github.io/spatial4d/qa_examples/navigation/0qw2HOHjiyU.mp4) comes from Wang et al., [Spatial4D-Bench Route Plan](https://spatial4d-bench.github.io/spatial4d/), via Han et al., [RoomTour3D](https://roomtour3d.github.io/). The [authors’ Route Plan terms](https://github.com/spatial4d-bench/spatial4d/blob/0f2ec818e01ae22918538df2a07aa83f45456605/index.html#L1573-L1580) apply. The excerpt is trimmed to 31–42 seconds and re-encoded. The demos adjust playback speed, freeze frames, add markings, diagrams, captions and optional synthesized narration. The excerpt, frames, annotated media and both adapted demos are licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
