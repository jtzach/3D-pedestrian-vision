"""Reproduce the two annotation queries and the training-pair screen.

Python 3.8+, standard library. Reads local 3DSSG and 3RScan metadata only.
See README.md for sources, exact definitions and interpretation.
"""
import argparse
from collections import Counter, defaultdict
from hashlib import sha256
from io import BytesIO
from itertools import combinations
import json
from pathlib import Path
from zipfile import ZipFile


HASHES = {
    "3DSSG.zip": "851756f569082fb5e495afc7b506bb0a7855dbfd3ed2381662740029de4230c9",
    "3RScan.json": "674a00f50f76b198b9de44efd86c390fea3da37ba8f12cf8ccd00045e265fa64",
}
SUPPORT = {"standing on", "lying on", "supported by", "leaning against", "hanging on"}
CUSHIONS = ("bcb0fe17-4f39-2c70-9d19-dafd03e967d8",
            "bcb0fe19-4f39-2c70-9cb7-a6993671cc91")
PLANT_ROOM = "4acaebcc-6c10-2a2a-858b-29c7e4fb410d"


def checked_bytes(path, name):
    data = Path(path).read_bytes()
    if sha256(data).hexdigest() != HASHES[name]:
        raise ValueError(f"Unexpected {name} release. See study/README.md.")
    return data


def load(archive, metadata):
    """Keep local object IDs in each scan. 'global_id' is a category ID."""
    meta = json.loads(checked_bytes(metadata, "3RScan.json"))
    train = {r["reference"]: r for r in meta if r["type"] == "train"}
    with ZipFile(BytesIO(checked_bytes(archive, "3DSSG.zip"))) as z:
        labels = {row["scan"]: {int(o["id"]): o["label"] for o in row["objects"]}
                  for row in json.loads(z.read("3DSSG/objects.json"))["scans"]}
        edges = {row["scan"]: {(a, pred, b) for a, b, _, pred in row["relationships"]}
                 for row in json.loads(z.read("3DSSG/relationships.json"))["scans"]}
    return train, labels, edges


def scans(room):
    return [room["reference"]] + [s["reference"] for s in room["scans"]]


def ambiguous_ids(room):
    return {match[field] for group in room.get("ambiguity", []) for match in group
            for field in ("instance_source", "instance_target")}


def unique_support(edges):
    """Keep only one distinct direct predicate–target annotation per subject."""
    by_id = defaultdict(set)
    for obj, predicate, target in edges:
        if predicate in SUPPORT:
            by_id[obj].add((predicate, target))
    return {obj: next(iter(facts)) for obj, facts in by_id.items() if len(facts) == 1}


def changes(labels_a, labels_b, support_a, support_b, ambiguous):
    stable = {i for i in labels_a.keys() & labels_b.keys()
              if labels_a[i] == labels_b[i]} - ambiguous
    result = []
    for obj in sorted(support_a.keys() & support_b.keys()):
        x, y = support_a[obj][1], support_b[obj][1]
        ids = {obj, x, y}
        if len(ids) == 3 and ids <= stable and labels_a[x] != labels_a[y]:
            result.append(obj)
    return result


def screen(train, labels, edges):
    """Use every within-environment pair once. Pair order is not chronology."""
    candidates = []
    total = 0
    for ref, room in sorted(train.items()):
        ambiguous = ambiguous_ids(room)
        support = {s: unique_support(edges[s]) for s in scans(room)}
        for a, b in combinations(support, 2):
            total += 1
            ids = changes(labels[a], labels[b], support[a], support[b], ambiguous)
            if ids:
                candidates.append({"environment": ref, "scans": [a, b], "objects": ids})
    summary = {"environments": len(train), "unordered_pairs": total}
    for minimum in (1, 2):
        hits = [c for c in candidates if len(c["objects"]) >= minimum]
        summary[f"at_least_{minimum}_changed"] = {
            "pairs": len(hits), "environments": len({c["environment"] for c in hits})}
    return summary, candidates


def coobserved(rows, targets):
    """Match the unordered pair of support IDs in one scan, allowing unknowns.

    An incomplete scan remains possible only when the observed entries fit.
    """
    unresolved = False
    for row in rows:
        if len(row) != len(targets):
            raise ValueError("Expected one entry per queried object.")
        observed = Counter(x for x in row if x is not None)
        if observed - Counter(targets):
            continue
        if None not in row:
            return "yes"
        unresolved = True
    return "unknown" if unresolved else "no"


def cushion_query(labels, edges):
    rows = []
    for s in CUSHIONS:
        expected = {1: "floor", 7: "cushion", 8: "cushion", 9: "chair"}
        if any(labels[s].get(i) != name for i, name in expected.items()):
            raise ValueError("Unexpected object labels in cushion example.")
        support = unique_support(edges[s])
        rows.append([support[i][1] if i in support else None for i in (7, 8)])
    masked = [rows[0], [rows[1][0], None]]
    return {"scans": list(CUSHIONS), "support_ids_for_7_and_8": rows,
            "floor_and_chair": coobserved(rows, (1, 9)),
            "mask_8_in_B": coobserved(masked, (1, 9)),
            "both_floor": coobserved(rows, (1, 1)),
            "both_chair": coobserved(rows, (9, 9))}


def plant_query(room, labels, edges):
    """Exact annotation retrieval. No negative spatial facts are inferred."""
    ids = scans(room)
    plant = {s for s in ids if (13, "standing on", 19) in edges[s]}
    cushion = {s for s in ids if (23, "leaning against", 21) in edges[s]}
    return {"reference": room["reference"], "scans": sorted(ids),
            "plant_13_on_table_19": sorted(plant),
            "cushion_23_leaning_against_21": sorted(cushion),
            "both_recorded": sorted(plant & cushion),
            "cushion_23_unannotated": sorted(s for s in ids if 23 not in labels[s])}


def verify(archive, metadata):
    train, labels, edges = load(archive, metadata)
    summary, candidates = screen(train, labels, edges)
    if CUSHIONS[1] not in scans(train[CUSHIONS[0]]):
        raise ValueError("Unpaired cushion scans.")
    return {"source_sha256": HASHES, "training_screen": summary,
            "cushions": cushion_query(labels, edges),
            "plant_and_cushion": plant_query(train[PLANT_ROOM], labels, edges)}, candidates


def output(obj, path):
    data = json.dumps(obj, indent=2) + "\n"
    if path:
        Path(path).write_bytes(data.encode("utf-8"))
    else:
        print(data, end="")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", help="Path to 3DSSG.zip")
    parser.add_argument("metadata", help="Path to 3RScan.json")
    parser.add_argument("--out", help="Write summary to a JSON file instead of stdout")
    parser.add_argument("--candidates", help="Also write candidate scan pairs and object IDs")
    args = parser.parse_args()
    result, pairs = verify(args.archive, args.metadata)
    output(result, args.out)
    if args.candidates:
        output(pairs, args.candidates)
