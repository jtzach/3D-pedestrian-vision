"""Decode missing route actions over an annotated landmark graph. Python 3.8+."""
import argparse
import json
from collections import defaultdict
from decimal import Decimal
from fractions import Fraction
from pathlib import Path


HEADINGS = ("E", "N", "W", "S")
TURN = {"L": 1, "R": -1, "U": 2}
ACTIONS = ("L", "R", "U", "up", "down")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def number(x):
    require(type(x) in (int, float, Decimal), "Expected a number")
    return Fraction(str(x))  # exact decimal products for ties such as .8*.5 == .4


def pairs(obj):
    """Reject duplicate keys in JSON, including repeated landmark IDs."""
    result = {}
    for key, value in obj:
        require(key not in result, "Duplicate key: " + key)
        result[key] = value
    return result


def load(filename):
    return json.loads(Path(filename).read_text(encoding="utf-8"), object_pairs_hook=pairs,
                      parse_float=Decimal)


def compile_graph(data):
    require(isinstance(data, dict), "Expected a graph object")
    require(data["source"] in ("synthetic", "human", "model"), "Invalid source")
    nodes = data["nodes"]
    require(isinstance(nodes, dict) and nodes, "Expected a nonempty nodes object")
    pos, labels = {}, defaultdict(set)
    for name, node in nodes.items():
        require(isinstance(node, dict), "Expected a landmark object")
        require(type(node["floor"]) is int, "Floor must be an integer")
        pos[name] = number(node["x"]), number(node["y"]), node["floor"]
        aliases = node.get("aliases", [])
        require(isinstance(aliases, list), "Aliases must be an array")
        for label in [name] + aliases:
            require(isinstance(label, str) and label.strip(), "Invalid label")
            require(label == name or label not in nodes, "Alias shadows ID: " + label)
            labels[label].add(name)

    require(isinstance(data["links"], list), "Links must be an array")
    links = defaultdict(list)
    for edge in data["links"]:
        require(isinstance(edge, dict), "Expected a link object")
        a, b = edge["from"], edge["to"]
        require(a in nodes and b in nodes, "Unknown link endpoint")
        x, y, f = pos[a]
        u, v, g = pos[b]
        score = number(edge["confidence"])
        require(0 <= score <= 1, "Confidence outside [0,1]")
        if f == g:
            require((x == u) != (y == v), "Expected cardinal link: %s to %s" % (a, b))
            require("entry" not in edge and "exit" not in edge, "Only stairs have entry/exit headings")
            entry = "E" if u > x else "W" if u < x else "N" if v > y else "S"
            action, exit_heading = "move", entry
        else:
            action = "up" if g > f else "down"
            entry, exit_heading = edge.get("entry"), edge.get("exit")
            for h in (entry, exit_heading):
                require(h is None or h in HEADINGS, "Invalid stair heading")
        if score:
            links[a].append((action, b, entry, exit_heading, score))
    return links, labels


def options(step):
    require(isinstance(step, dict) and len(step) == 1, "Expected one instruction")
    kind, arg = next(iter(step.items()))
    if kind == "move":
        require(isinstance(arg, str) and arg.strip(), "Invalid landmark")
        return ["move"]
    if (kind == "turn" and arg in TURN) or (kind == "stairs" and arg in ("up", "down")):
        return [arg]
    require(kind == "slot" and isinstance(arg, list) and arg
            and all(a in ACTIONS for a in arg) and len(set(arg)) == len(arg),
            "Expected move, turn, stairs or a nonempty slot with distinct actions")
    return arg


def advance(links, labels, node, facing, action, step):
    """Yield (new instance, heading, evidence multiplier). Never infer a link."""
    if action in TURN:
        yield node, HEADINGS[(HEADINGS.index(facing) + TURN[action]) % 4], 1
        return
    for kind, other, entry, exit_heading, weight in links[node]:
        if action != kind or entry not in (None, facing):
            continue
        if action == "move" and other not in labels[step["move"]]:
            continue
        yield other, exit_heading or facing, weight


def prepare(data):
    """Validate a graph and compile the same instruction stream for both decoders."""
    links, labels = compile_graph(data)
    start, heading, goal = data["start"], data["heading"], data["goal"]
    require(start in data["nodes"] and heading in HEADINGS, "Invalid start or heading")
    require(isinstance(goal, str) and goal.strip(), "Invalid goal")
    steps = data["instructions"]
    require(isinstance(steps, list), "Instructions must be an array")
    choices = [options(step) for step in steps]
    return links, labels, start, heading, goal, steps, choices


def solve(data, greedy=False):
    """Exact best path per answer, or a baseline committing after each landmark."""
    links, labels, start, heading, goal, steps, choices = prepare(data)
    defaults = [opts[0] for step, opts in zip(steps, choices) if "slot" in step]
    # State includes the complete answer prefix. Merging across prefixes could
    # silently discard a distinct but equally well-supported answer.
    states = {(start, heading, ()): (Fraction(1), (start,))}
    rejected = []
    for index, (step, opts) in enumerate(zip(steps, choices), 1):
        reached, tried = {}, defaultdict(set)
        for (node, facing, seq), (score, path) in states.items():
            for action in opts:
                prefix = seq + (action,) if "slot" in step else seq
                tried[prefix].add(node + "/" + facing)
                for other, h, weight in advance(links, labels, node, facing, action, step):
                    key = other, h, prefix
                    value = score * weight
                    if key not in reached or value > reached[key][0]:
                        reached[key] = value, path if other == node else path + (other,)
        surviving = {key[2] for key in reached}
        for seq, places in tried.items():
            if seq not in surviving:
                reason = "no matching directed link to " + step["move"] if "move" in step else "no matching stair link"
                rejected.append(dict(prefix=list(seq), step=index, states=sorted(places), reason=reason))
        if not reached:
            break
        if greedy and "move" in step and index < len(steps):
            # A local tie cannot be resolved by option order. At the final
            # step both decoders check the goal and rank complete answers.
            score = max(v[0] for v in reached.values())
            leaders = [k for k, v in reached.items() if v[0] == score]
            if len(leaders) > 1:
                prefix = min(k[2] for k in leaders)
                return dict(source=data["source"], status="ambiguous", ranked=[],
                            local_tie=dict(step=index, states=len(leaders)),
                            forced_choice=list(prefix) + defaults[len(prefix):],
                            eliminated=rejected)
            best = leaders[0]
            reached = {best: reached[best]}
        states = reached
    else:
        accepted = {k: v for k, v in states.items() if k[0] in labels[goal]}
        missing = {k[2] for k in states} - {k[2] for k in accepted}
        for seq in sorted(missing):
            places = sorted(n + "/" + h for n, h, s in states if s == seq)
            rejected.append(dict(prefix=list(seq), step=len(steps) + 1,
                                 states=places, reason="goal mismatch: " + goal))
        reached = accepted

    # Positive weights make the maximum-product recurrence exact. Ties use
    # input order for display only. They are never claimed as unique answers.
    ranked, scores = [], {}
    for k in sorted(reached, key=lambda key: -reached[key][0]):
        node, facing, seq = k
        if seq not in scores:
            score, path = reached[k]
            ranked.append(dict(sequence=list(seq), path=list(path), heading=facing, score=float(score)))
            scores[seq] = score
    if ranked:
        best = max(scores.values())
        status = "resolved" if sum(x == best for x in scores.values()) == 1 else "ambiguous"
        forced = ranked[0]["sequence"]
    else:
        status = "unsupported"
        # Last nonempty frontier, then first allowed action for unseen slots.
        prefix = max(states, key=lambda key: states[key][0])[2]
        forced = list(prefix) + defaults[len(prefix):]
    return dict(source=data["source"], status=status, ranked=ranked,
                forced_choice=forced, eliminated=rejected)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("file", nargs="?", type=Path, default=Path(__file__).with_name("example.json"))
    parser.add_argument("--json", action="store_true", help="print both complete result objects")
    args = parser.parse_args()
    try:
        data = load(args.file)
        runs = {"full": solve(data), "greedy": solve(data, greedy=True)}
    except (OSError, KeyError, ValueError, TypeError) as error:
        parser.error("Cannot read case: " + str(error))
    if args.json:
        print(json.dumps(runs, indent=2))
        return
    print("Graph source:", data["source"])
    for name, result in runs.items():
        print("\n" + name.upper(), result["status"])
        if "local_tie" in result:
            print("  Local tie at step {step} between {states} states".format(**result["local_tie"]))
        for row in result["ranked"]:
            print("  %s  score %.6g  %s" % (" ".join(row["sequence"]), row["score"],
                                            " -> ".join(row["path"])))
        for why in result["eliminated"]:
            print("  Reject %s at step %d from %s: %s" %
                  (" ".join(why["prefix"]) or "(start)", why["step"],
                   ", ".join(why["states"]), why["reason"]))
        if result["status"] != "resolved":
            print("  Forced guess only:", " ".join(result["forced_choice"]))


if __name__ == "__main__":
    main()
