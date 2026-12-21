# Can the whole route be used on one visit?

Gate 1 was open on visit A. Gate 2 was open on visit B. A map that keeps both observations offers a 24 m shortcut that nobody could take on either visit.

[Station data](station.json) · [Path verifier](verify.py) · [Real scan counts](scan_counts.py) · [Tests](test_verify.py)

## Synthetic station

```text
N ────────── 24 m ────────── R
│                            │
8 m                          8 m
│                            │
E ─── 12 m ─── M ─── 12 m ─── P
      Gate 1         Gate 2
```

The graph is fixed, undirected and completely known. The same traveller goes from entrance E to platform P. Passage conditions stay constant within a visit. The bypass E–N–R–P is observed open on both visits. Frame labels A01 and A02 describe the two gates. A03 through A05 describe the three bypass links in order. Visit B has corresponding labels. All labels, lengths and observations are illustrative.

| Evidence | Gate 1 | Gate 2 | Shortest distance |
|---|---|---|---|
| Visit A | Open | Blocked | 40 m |
| Visit B | Blocked | Open | 40 m |
| Pool open reports across visits | Open A01 | Open B02 | 24 m, spurious |
| Reassign only gate 2, visit A | Open | Open | 24 m |
| Reassign only gate 2, visit B | Blocked | Blocked | 40 m |
| Hide B01 in original B | Unknown | Open | 24 m possible, 40 m confirmed |

The pooling control reports the exact distance on an invalid merged graph. Swapping the visit assignments of A02 and B02 preserves the total number of open observations while changing the correct answers. Masking B01 leaves a usable bypass and insufficient evidence to rule out a shorter route.

## Verification

Run the following commands at the repository root with Python 3.8 or later. All scripts use the standard library.

```sh
python -B paths/verify.py
python -B paths/verify.py --json
python -B paths/verify.py --states unknown open open
python -B -m unittest discover -s paths -v
```

For each visit, Dijkstra's algorithm runs twice. Allowing open and unknown links gives the lower bound. Restricting the graph to open links gives the upper bound and a confirmed route if one exists. A missing path has infinite length, represented by `null` in JSON.

- **Exact** means the two finite bounds agree.
- **Impossible** means no path exists even if every unknown link is open.
- **Unknown** covers all other cases. A confirmed fallback may still exist.

The audit varies gate 1, gate 2 and the bypass independently over open, blocked and unknown. The three bypass links share one state. For each of the 27 inputs, an independent check resolves every unknown both ways and evaluates the two corridors directly. The bounds agree in all 27 checks. Eight inputs have an exact distance, five are impossible, and fourteen remain unknown. Three of the unknown cases have a confirmed 40 m fallback. These are logic checks with supplied observations. No video model was evaluated.

## How often do door annotations change across scans?

A separate screen uses [3RScan](https://waldjohannau.github.io/RIO/) (Wald et al., ICCV 2019) and [3DSSG](https://3dssg.github.io/) (Wald et al., CVPR 2020). It measures the availability of candidate scenes for review. The synthetic station above has no assumed correspondence to a scanned building.

| Training data | Scan pairs | Distinct environments |
|---|---:|---:|
| All pairs within an environment | 1,556 | 385 |
| At least one comparable door | 394 | 111 |
| At least one changed door state | 96 | 26 |
| At least two comparable doors | 84 | 37 |
| At least two changed door states | 3 | 2 |
| Changes in opposite directions | 2 | 1 |

We enumerate every unordered pair of scans within each training environment, including pairs of rescans. We match instance `id` within the environment and exclude both sides of any ambiguity listed in the [3RScan metadata](https://github.com/WaldJohannaU/3RScan#data-organization-and-format). Both records must have label `door` and exactly one distinct state, either `open` or `closed`, in `attributes.state` from `3DSSG/objects.json`.

In scan `47319774`, door 9 is marked closed and door 20 open. Scans `47319776` and `47319778` reverse those labels. The two pairs share one scan and one environment. These annotations alone establish neither the order of the visits nor whether the doors lie on the same path. A closed door may still be passable. Geometry, visibility and the traveller's ability to open a door would need independent review.

To reproduce the table and full scan IDs, obtain the authors' [3DSSG.zip](https://campar.in.tum.de/public_datasets/3DSSG/3DSSG.zip) and [3RScan.json](https://campar.in.tum.de/public_datasets/3RScan/3RScan.json) and run

```sh
python -B paths/scan_counts.py /path/to/3DSSG.zip /path/to/3RScan.json --examples
```

The script verifies the two SHA-256 digests pinned in [scan_counts.py](scan_counts.py). Set `ANNOTATIONS_DIR` to the directory containing both files to include the full data check in the test command. No images or meshes are required.
