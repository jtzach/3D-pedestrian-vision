# Which observations belong to the same visit?

This small, reproducible study checks spatial claims against repeated indoor scans. It uses existing human and semi-automatic annotations as input. All counts below describe the source records. Model performance and the reliability of the underlying geometry remain open questions.

[Reproduce the counts](#reproduction) · [Results and scan IDs](results.json) · [Python implementation](verify.py)

## Two cushions

**Does either scan record one cushion on the floor and the other on the chair?** Both locations appear in the data. Neither scan records that combination.

| 3RScan training scan | Cushion 7 | Cushion 8 |
|---|---|---|
| A · `bcb0fe17-4f39-2c70-9d19-dafd03e967d8` | Lying on floor 1 | Lying on floor 1 |
| B · `bcb0fe19-4f39-2c70-9cb7-a6993671cc91` | Lying on chair 9 | Lying on chair 9 |

The query compares the unordered pair of direct supports in each scan. Exchanging the cushion identities leaves the answer unchanged. Either scan can establish a positive answer. Scan A confirms **both on the floor**, and scan B confirms **both on the chair**.

For a missing-evidence control, hide the support of cushion 8 in scan B. The mixed configuration now has answer **unknown**. A rules it out, but B could still contain it. The rule only returns **no** when every observed scan contradicts the requested pair under the single-support convention. It makes no claim about the interval between scans or other physical contacts.

## A plant and a cushion across eight scans

In another environment, two independent sets of annotations let us check how often the relevant evidence overlaps.

| Exact 3DSSG relation | Scans recording it |
|---|---:|
| Plant 13 standing on table 19 | 2 |
| Cushion 23 leaning against cushion 21 | 3 |
| Both relations in the same scan | **0** |

The environment reference is `4acaebcc-6c10-2a2a-858b-29c7e4fb410d`. The [result file](results.json) lists all eight scan IDs and both supporting sets. Their intersection is empty. This is a retrieval result about recorded relations. A cushion can lie on a sofa and lean against another cushion at the same time. In the scan starting with `754e884c`, cushion 23 has no object annotation. Its absence from the annotations does not establish removal.

## Screening potential cases

The [3RScan metadata](https://github.com/WaldJohannaU/3RScan#data-organization-and-format) group scans by physical environment. We enumerated every unordered pair within each training environment, including pairs of rescans. Scan order carries no chronological meaning here.

| Training selection | Scan pairs | Distinct environments |
|---|---:|---:|
| All within-environment pairs | 1,556 | 385 |
| At least one qualifying object | 221 | 70 |
| At least two qualifying objects | 39 | 18 |

An object qualifies under the following annotation rules.

1. In each scan, the object has exactly one distinct recorded predicate–target pair among `standing on`, `lying on`, `supported by`, `leaning against` and `hanging on`. This is a study-specific choice of direct support relations.
2. The target changes to another object of a different class. The subject and the two targets must have three distinct instance IDs.
3. All three IDs appear with stable labels in both scans. We exclude IDs on either side of any identity ambiguity listed for that environment.

These are candidates for visual review. A recorded change can reflect incomplete coverage or differences in annotation. Pairs from one room share evidence, and the stricter row is a subset of the preceding row. Any later evaluation should separate development and evaluation environments and have reviewers check the source observations. The two examples here come from training data.

## Reproduction

Use the [3DSSG release](https://3dssg.github.io/) by Wald et al. (CVPR 2020) and the [3RScan release](https://waldjohannau.github.io/RIO/) by Wald et al. (ICCV 2019). The calculation needs only the official [3DSSG.zip](https://campar.in.tum.de/public_datasets/3DSSG/3DSSG.zip) and [3RScan.json](https://campar.in.tum.de/public_datasets/3RScan/3RScan.json). The authors handle scene imagery and mesh access separately.

From the repository root, using Python 3.8 or later with the standard library, run the following commands. The second command also saves the qualifying scan pairs and changed subject IDs for review.

```sh
python -B study/verify.py /path/to/3DSSG.zip /path/to/3RScan.json
python -B study/verify.py /path/to/3DSSG.zip /path/to/3RScan.json --out reproduced.json --candidates candidates.json
python -B -m unittest discover -s study -v
```

Set `ANNOTATIONS_DIR` to the directory containing both files to enable the full release test. It checks the derived results against [results.json](results.json) and verifies that the two-cushion pair passed the screening rules. The remaining tests use small fixtures. The script checks the SHA-256 digest of each input against the pinned release before reading the records.

The [3DSSG format](https://github.com/3DSSG/3DSSG.github.io/blob/master/README.md#data-formats) supplies the object instance `id` in `3DSSG/objects.json` and directed triples in `3DSSG/relationships.json`. The field `global_id` identifies the class. Cross-visit identity uses the 3RScan instance ID within the given environment.
