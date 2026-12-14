# Space in Motion

[Open all ten interactive experiments](https://jtzach.github.io/3D-pedestrian-vision/#gallery)

How should an observation of a changed scene alter a transport decision? Each experiment isolates one decision with synthetic inputs, a small model and an animated view. The controls recompute the outcome in the browser.

## Two experiments to start with

**[The phantom route](https://jtzach.github.io/3D-pedestrian-vision/#01)**

A traveller moves at 1.2 m/s. A train leaves after 70 seconds. The first gate closes at 22 seconds and the second opens at 43 seconds. Neither snapshot alone shows a complete shortcut. A traveller can still cross the first gate, wait 10.5 seconds and reach the platform in 63 seconds.

| Gate order | Merged map | Earliest guaranteed arrival | Result |
| --- | ---: | ---: | --- |
| G1 first | 52.5 s | 63 s | Boards |
| G2 first | 52.5 s | 77.5 s | Misses |
| G1 first, ±4 s | 52.5 s | 67 s | Boards |
| G1 first, ±5 s | 52.5 s | 77.5 s | Depends on the unobserved timing |

The first crossing ends at 17.5 seconds. At ±5 seconds the first gate could close at 17 seconds. The robust route therefore takes the bypass. Try reviewing one simulated recording. Verifying G2 leaves the first crossing uncertain. Verifying G1 at 22 seconds guarantees an arrival by 68 seconds even if G2 opens at 48 seconds. The model assumes one change per gate and free waiting at nodes. It runs earliest-arrival search once with guaranteed intervals and again with possible intervals.

**[One more photograph](https://jtzach.github.io/3D-pedestrian-vision/#05)**

One visible step can disprove a step-free connection. Certifying the connection requires observing all three joints. Compare cameras with different occlusions. The objective is the probability of settling the question under a stated prior. It assumes perfect recognition within the visible area.

## Other experiments

| Demo | Change to try | Computation |
| --- | --- | --- |
| [02 · Yesterday’s shortcut](https://jtzach.github.io/3D-pedestrian-vision/#02) | Widen a passenger footprint or restrict right-angle turns | Visibility graph or grid search by heading and turn count |
| [03 · Tight connection](https://jtzach.github.io/3D-pedestrian-vision/#03) | Reduce the longest lift wait by one minute | Worst-case transfer to the next service |
| [04 · Concourse crossing](https://jtzach.github.io/3D-pedestrian-vision/#04) | Release opposing robots independently | Space-time reservations and pairwise conflicts |
| [06 · Bay Bridge alerts](https://jtzach.github.io/3D-pedestrian-vision/#06) | Spread an identical number of diversion alerts | Queues on two capacity-limited paths |
| [07 · Moving shade](https://jtzach.github.io/3D-pedestrian-vision/#07) | Shift departure to the afternoon | Shadow projection and a time-indexed route search |
| [08 · Move one fixture](https://jtzach.github.io/3D-pedestrian-vision/#08) | Switch the busiest entrance | Demand-weighted shortest paths after each design edit |
| [09 · Curbside choreography](https://jtzach.github.io/3D-pedestrian-vision/#09) | Assign the whole group before dispatch | Branch-and-bound search over pickup bays |
| [10 · Bridge works](https://jtzach.github.io/3D-pedestrian-vision/#10) | Reorder five overlapping closures | Enumeration of 120 repair schedules |

## From observations to decisions

[ReScene4D](https://www.easteine.com/rescene4d/) studies how to preserve object identities across intermittent scans. [Spatial4D-Bench](https://spatial4d-bench.github.io/spatial4d/) evaluates spatial reasoning over time. These independent illustrations supply scene changes directly. They do not run either project's models or reuse its data.

A possible study would convert changes in tracked objects into time intervals of route availability. Compare the latest scan, the union of scans and a planner that accounts for observation gaps. Hold out intermediate observations to check false route recommendations, missed trips and unnecessary detours. Then ask which additional camera view would change the travel decision most often.

## Run locally

Open `index.html` in a recent browser. No packages, API keys or build step are needed. Drag the timeline to pause and inspect a frame. Use the arrow buttons to switch demos or share a link with a fragment from `#01` to `#10`. When the page background has focus, Left and Right switch demos and Space toggles playback.

Run `node test.cjs` to check representative results, seek consistency and drawing inputs. Tests use Node's built-in assertions with a stand-in canvas. They do not compare rendered pixels.

All scenes and figures are illustrative. No timings, access assessments or route suggestions are intended for real trips.
