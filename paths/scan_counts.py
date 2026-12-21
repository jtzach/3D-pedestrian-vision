"""Count paired door-state annotations in the 3RScan training split.

Requires only the two pinned annotation files. No images, meshes or routes
are read. Counts describe records, not route feasibility or model accuracy.
"""
import argparse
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


def checked_bytes(path, name):
    data = Path(path).read_bytes()
    if sha256(data).hexdigest() != HASHES[name]:
        raise ValueError(f"Unexpected {name} release. See paths/README.md.")
    return data


def door_states(objects):
    """Keep only doors with a single explicit open or closed annotation."""
    doors = {}
    for obj in objects:
        states = set(obj.get("attributes", {}).get("state", []))
        if obj["label"] == "door" and states in ({"closed"}, {"open"}):
            doors[int(obj["id"])] = next(iter(states))
    return doors


def read_files(archive, metadata):
    rooms = json.loads(checked_bytes(metadata, "3RScan.json"))
    with ZipFile(BytesIO(checked_bytes(archive, "3DSSG.zip"))) as z:
        records = json.loads(z.read("3DSSG/objects.json"))["scans"]
    return rooms, {r["scan"]: door_states(r["objects"]) for r in records}


def compare(rooms, states):
    """Enumerate pairs within environments. A and B have no time ordering."""
    for room in rooms:
        if room["type"] != "train":
            continue
        ref = room["reference"]
        scans = [ref] + [s["reference"] for s in room["scans"]]
        ambiguous = {item[field] for group in room.get("ambiguity", [])
                     for item in group for field in ("instance_source", "instance_target")}
        for a, b in combinations(scans, 2):
            x, y = states[a], states[b]
            shared = (x.keys() & y.keys()) - ambiguous
            differences = [(i, x[i], y[i]) for i in sorted(shared) if x[i] != y[i]]
            yield ref, a, b, len(shared), differences


def count(rooms, states):
    groups = {name: [] for name in ("all", "comparable", "changed",
                                     "two_comparable", "two_changed", "opposite_changes")}
    examples = []
    for ref, a, b, matched, changes in compare(rooms, states):
        groups["all"].append(ref)
        if matched:
            groups["comparable"].append(ref)
        if changes:
            groups["changed"].append(ref)
        if matched >= 2:
            groups["two_comparable"].append(ref)
        if len(changes) >= 2:
            groups["two_changed"].append(ref)
        if len({before for _, before, _ in changes}) == 2:
            groups["opposite_changes"].append(ref)
            examples.append({"scan_A": a, "scan_B": b, "door_id_state_A_state_B": changes})
    summary = {k: {"pairs": len(refs), "environments": len(set(refs))}
               for k, refs in groups.items()}
    return summary, examples


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", help="Path to 3DSSG.zip")
    parser.add_argument("metadata", help="Path to 3RScan.json")
    parser.add_argument("--examples", action="store_true", help="Include opposite-change scan IDs")
    args = parser.parse_args()
    summary, examples = count(*read_files(args.archive, args.metadata))
    output = {"training_annotation_counts": summary}
    if args.examples:
        output["opposite_change_examples"] = examples
    print(json.dumps(output, indent=2))
