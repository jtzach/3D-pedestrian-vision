"""Reproduce the proposed VSI-Bench comparison from the official test.jsonl.

Only public IDs, route question wording and scene identifiers determine the split.
No answer or video is written to the manifest. This is a study split, not an
official benchmark partition. Uses only Python's standard library.
"""
import argparse
import collections
import hashlib
import json
import re
from pathlib import Path

SHA256 = "aa3ff8cc2010e555f4f865ff96483812ec0b275005b68562f53bb114ad4db9db"
PILOT = {5000, 5013, 5054, 5074, 5086, 5103, 5107, 5118, 5128, 5141}
QUOTAS = {"arkitscenes": 5, "scannet": 3, "scannetpp": 2}


def prepare(src):
    raw = Path(src).read_bytes()
    if hashlib.sha256(raw).hexdigest() != SHA256:
        raise ValueError("Unexpected release. Use the test.jsonl linked in BENCHMARKS.md.")
    questions = {}
    scenes = set()
    for line in raw.splitlines():
        if not line.strip():
            continue
        row = json.loads(line)
        if row["question_type"] != "route_planning":
            continue
        key = row["id"]
        scene = (row["dataset"], row["scene_name"])
        if key in questions or scene in scenes:
            raise ValueError("Duplicate route or video")
        scenes.add(scene)
        q = row["question"]
        blanks = len(re.findall(r"\d+\.\s*\[please fill in\]", q, re.I))
        mentions = bool(re.search(r"\b(?:door|doorway|doorframe)s?\b", q, re.I))
        questions[key] = (scene[0], blanks, mentions)
    if len(questions) != 194 or not PILOT.issubset(questions):
        raise ValueError("Wrong question set")

    def order(i):
        return hashlib.sha256(f"doorway-study-v1/{i}".encode()).digest()

    dev = set(PILOT)
    for dataset, n in QUOTAS.items():
        choices = [i for i in questions if i not in PILOT and questions[i][0] == dataset]
        dev.update(sorted(choices, key=order)[:n])
    comparison = set(questions) - dev
    if len(dev) != 20 or len(comparison) != 174:
        raise ValueError("Unexpected split size")

    def totals(ids):
        return {"routes": len(ids),
                "mention_door": sum(questions[i][2] for i in ids),
                "mention_door_and_multiple_blanks":
                    sum(questions[i][2] and questions[i][1] >= 2 for i in ids),
                "sources": dict(sorted(collections.Counter(questions[i][0] for i in ids).items()))}

    return {"scope": "Proposed exploratory split of public VSI-Bench Route Planning",
            "source_sha256": SHA256, "all": totals(questions),
            "development": totals(dev), "comparison": totals(comparison),
            "pilot_ids": sorted(PILOT), "development_ids": sorted(dev),
            "comparison_ids": sorted(comparison)}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("test_jsonl")
    parser.add_argument("--out", type=Path)
    args = parser.parse_args()
    result = json.dumps(prepare(args.test_jsonl), indent=2)
    if args.out:
        args.out.write_bytes((result + "\n").encode())
    else:
        print(result)
