# How can we solve VSI-Bench Route Plan?

Research visit proposal by Ioannis Tzachristas, Technical University of Munich. My goal is to develop a method that recovers every missing turn from a walkthrough of an unfamiliar building.

[Website](https://jtzach.github.io/3D-pedestrian-vision/) · [Two-page proposal](Route-Plan-proposal.pdf) · [90-second pitch](https://jtzach.github.io/3D-pedestrian-vision/Route-Plan.mp4?v=research2) · [Narration](route-script.txt)

## A worked example

![Video to floor plan and route, with the algorithms at each stage](framework.svg)

The first automated attempt at VSI-Bench Route Plan question 5128 failed. A revised method matched a pair of speakers, estimated the table surface and combined separate rug patches. It recovered left, right, left. The reference was known during development.

[Inspect the reconstructed room](https://jtzach.github.io/3D-pedestrian-vision/#results) · [Frame removal test](vsi/#frame-removal-test) · [Source and credits](vsi/#media)

## Experiment

The planned pilot would compare direct video answers and explicit floor plans on ten randomly chosen, previously unseen Route Plan clips. Freeze the method before drawing the sample. Use the same input frames and instructions. Record predictions before unsealing the references, count only exact sequences, and include missing answers as failures. The pilot has not run.

A second visit to the same building would test whether a model can distinguish a change of viewpoint from a moved landmark. The study would compare instructions that should change against those that should stay the same. I would also welcome the opportunity to contribute to the Stanford CIFE project [Queryable Spatio-Temporal 4D Representation for Construction Progress Monitoring](https://cife.stanford.edu/queryable-spatio-temporal-4d-representation-construction-progress-monitoring). Drawing on [ReScene4D](https://www.easteine.com/rescene4d/), I could evaluate how reliably a model distinguishes new construction from a change of viewpoint across scans.

The narration uses Kokoro. [Silent presentation](https://jtzach.github.io/3D-pedestrian-vision/Route-Plan-silent.mp4?v=research2) · [Captions](route.srt)
