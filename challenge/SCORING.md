# Scoring a MoveLess inspection policy

The public cases form a development suite. Use unseen layouts to evaluate generalisation. The checker uses only the Python standard library and was tested with Python 3.11.

## Reproduce the baseline

Run these commands from this directory. Use a shell with UTF-8 output redirection, such as PowerShell 7 or Bash.

```sh
python -B test_check_joint.py
python -B check_joint.py scenes.json --policy > reference.json
python -B score.py scenes.json --example > predictions.json
python -B score.py scenes.json predictions.json --cap 0 --reference reference.json > report.json
```

The example always predicts impossibility. On the initial 64 scenes this scores 429/1,024 worlds correctly but certifies only 112/1,024. To score a different submission, replace predictions.json and set the cap to 0, 1, 2, 3 or 4. Omitting `--reference` recomputes optimal masks from geometry. Only use a trusted reference generated from the same scene file. Keep reference answers, reports and solver outputs out of the model input.

## Submit a deterministic tree for every scene

Submit one JSON object with exactly the scene IDs as keys. Each value is a tree. Here is an illustrative one-inspection tree for one entry.

```json
{
  "inspect": 2,
  "zero": {"move": []},
  "one": {"move": [0, 3]}
}
```

An inspection reveals one bit perfectly. In the addition track zero means the site is clear and one means blocked. In the relocation track zero places the obstacle at its alternative position and one at its primary position. Number sites and objects from zero in input order. Include both branches, even if they make the same recommendation. Never inspect a bit twice on the same path. The cap applies to every root-to-leaf path.

Leaves have exactly one field.

- `{"move": [0, 3]}` selects prescribed translations for objects 0 and 3. The list is an unordered subset. Empty means leave the scene unchanged.
- `{"impossible": true}` says no permitted intervention works.
- `{"abstain": true}` withholds an answer and earns no credit.

Missing or duplicate IDs, unknown fields, repeated object indices, out-of-range values and budget violations invalidate a submission. A well-formed infeasible move scores zero. The benchmark scores the choice of edited objects. It allows legal execution orders and routes to be checked separately within each world.

## Read the report

Each scene includes a per-world record of view count, predicted mask, correctness and certification. Bit j of a mask selects object j. The values 0, −1 and null indicate no change, impossibility and abstention respectively. A world number records the inspection outcomes as binary digits, with site zero as the least significant bit.

- **Accuracy** counts all tied optima as correct. Any correct guess earns accuracy credit.
- **Certified coverage** requires the action to be optimal for every world consistent with the leaf. Uncertified answers include wrong answers and lucky guesses. The field `correct_guesses` counts only the lucky ones. These fractions use all worlds as the denominator.
- **Accuracy and coverage ceilings** independently maximise each metric for the specified cap. They assume uniform worlds and perfect knowledge of the answers conditional on obtaining evidence. They are information bounds.
- **Mean views** counts inspections including abstentions. Redundant views are inspections after some shared optimum was already available on that branch. Excess views compare expected inspections with the optimal adaptive policy, only on fully certified scenes. A policy can make inefficient early choices even if no late views are redundant.
- **Pair accuracy** requires both answers to be correct for two worlds differing in one bit. Disjoint pairs force a change of decision. Overlap pairs have at least one common optimal action.

The macro section averages scene rates equally. Undefined rates are null and omitted from that metric's average. Check `contributing_scenes` before comparing conditional metrics. The paired worlds share geometry and are dependent.

## Independent reference

The Python checker orders each edit subset using a precedence graph. A translation crossing a source must wait for that item to move. Crossing its destination must happen first. It then searches synchronous layers of traveller positions, headings and remaining turn budgets, pruning with reverse distances and earlier arrivals at identical joint states. It minimises the count of moved objects and then total displacement. Tests include 300 tiny grids checked by explicit path enumeration, and 2,560 edit subsets checked by enumerating move orders.

The optional policy audit evaluates every partial observation. A policy can stop when all compatible worlds share a tied optimal answer, including a common impossibility. Otherwise the expected inspection cost is one plus the smallest mean cost of the two branches over possible next inspections. Under a hard cap, maximise the sum of branch scores instead. With no remaining views, the best guess covers as many compatible worlds as agree on one answer, whereas a certified decision must cover the entire leaf.

When bits only add walls, each additional wall can only shrink the feasible edit set. Agreement on an optimum between the least and most obstructed completions certifies that optimum everywhere in between. Alternative obstacle positions break this nesting. The field `false_corner_certificates` counts partial observations where the two extreme worlds share an optimum but the full set does not.
