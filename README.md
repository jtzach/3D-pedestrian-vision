# 4D scene understanding across visits

**Can a model distinguish two facts observed in one scan from the same facts observed on different visits?** A proposed four-week research visit by Ioannis Tzachristas, Technical University of Munich.

[Interactive study](https://jtzach.github.io/3D-pedestrian-vision/) · [One-page proposal](Route-Plan-proposal.pdf) · [Three-minute presentation](https://jtzach.github.io/3D-pedestrian-vision/Route-Plan.mp4) · [Reproduce the annotation analysis](study/)

![Two recorded visits, the support relation for each object and a check for simultaneous evidence](Scene-study.png)

## What is already working?

The [interactive example](https://jtzach.github.io/3D-pedestrian-vision/#overview) uses two real 3RScan visits and 3DSSG annotations. The room geometry and colours are schematic. In A, both cushions were labelled as lying on the floor. In B, both were labelled as lying on the chair. Neither record shows a mixed arrangement. Exchanging the visit IDs on one cushion’s two relations produces a positive control with the same pooled facts. Masking one support label in B makes the original question unanswerable.

Our [screening script](study/verify.py) identifies 39 pairs from 18 training environments for review. The [data notes](study/README.md) specify the filters, checksums and a second example spanning eight visits. Those counts come from annotations. No model evaluation on these questions has been run.

## Connection to Gradient Spaces

The [3D Scene Graph of Armeni et al.](https://openaccess.thecvf.com/content_ICCV_2019/papers/Armeni_3D_Scene_Graph_A_Structure_for_Unified_Semantics_3D_Space_ICCV_2019_paper.pdf) represents objects and their relationships within buildings. [ReScene4D by Steiner et al.](https://www.easteine.com/rescene4d/) maintains object identity across separate scans. Their [Stanford CIFE project](https://cife.stanford.edu/queryable-spatio-temporal-4d-representation-construction-progress-monitoring) proposes querying sparsely recorded construction sites. The shelving and cart on the site illustrate a potential query. They are a constructed example.

[Situat3DChange](https://arxiv.org/abs/2510.11509) addresses change questions, descriptions and rearrangement. [R4DSG](https://arxiv.org/abs/2608.11017) uses a temporal scene graph for questions about long first-person videos. My proposed contribution is a paired test of whether systems can identify evidence from the same visit, explain the source of a wrong answer and withhold a claim when a critical observation is missing.

## Experiment

1. **Review.** Before arrival prepare a draft and questions. During weeks 1–2, review both object identities and relations. Select at most one pair per room, aiming for ten rooms. Exclude ambiguous identities, incompatible labels and cases where an alternative support cannot rule out the queried relation. Record exclusions. Keep the two published examples for development only.
2. **Construct controls.** For each eligible pair, use questions about two different objects. Match the observations by instance and scan. Create positive, negative and masked examples. For a paired control, exchange the visit IDs of one object’s two records, retaining the object IDs, relation labels, multiplicities and wording. Keep only controls that change the reference answer. Randomize input order and explicitly separate constructed cases from source observations.
3. **Compare.** During weeks 3–4, freeze the inputs, prompts and scoring rules. Test GPT-6.3 Astra on the same facts with visit labels removed, with visits identified and with an explicit graph check. The model translates the question into two predicates. The checker looks up those predicates by scan. It has no answer key. With correct predicates and fully annotated relations this is a deterministic check, so separately evaluate errors in mapping language to predicates. In a visual extension, replace reviewed identities and then relations with predictions where RGB-D data, permissions and model weights allow.
4. **Score.** A positive answer needs a supporting visit. A negative answer needs a contradicted condition for every visit. In all other cases return unknown. Score a pair as correct only when both the original and the exchanged case are correct. A deterministic model given identical pooled facts cannot answer both correctly. The main comparison is between labelled observations with and without verification. Report per-room paired accuracy, false positives on negatives, recall on positives, accuracy on unknowns and evidence citation errors. Keep refusals and invalid outputs visible. Report a smaller pilot if fewer rooms qualify.

The claim is restricted to what the recorded visits support. The pilot cannot reconstruct events during the gaps between scans or establish a general benchmark ranking.

## Supplementary demonstrations

[Interactive spatial examples](https://jtzach.github.io/3D-pedestrian-vision/examples.html) · [Navigation benchmark references](BENCHMARKS.md) · [Silent film](https://jtzach.github.io/3D-pedestrian-vision/Route-Plan-silent.mp4) · [Script](route-script.txt) · [Subtitles](route.srt)

The short Spatial4D-Bench example uses a single walkthrough. A guided solver recovers an indoor turn from selected landmarks. [Measurements, visual assumptions and attribution](figure9/). The [synthetic station](solver/) illustrates how a later observation disambiguates a route.

The original 4D diagrams use facts derived from [3RScan](https://waldjohannau.github.io/RIO/) and [3DSSG](https://3dssg.github.io/) by Wald et al. The adapted video and annotated frames from Spatial4D-Bench via RoomTour3D are attributed in [the credits](figure9/#credits). The presentations are distributed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The voice was synthesized locally with Kokoro. Select **Play silently** to narrate the presentation yourself.
