"""Check visit-specific routes on the supplied synthetic station graph.

Run 'python paths/verify.py' for the worked examples and exhaustive audit.
Each distance is in metres. None means that no route exists in that graph.
"""
import argparse
from collections import Counter
from heapq import heappop, heappush
from itertools import product
import json
from pathlib import Path


STATION = Path(__file__).with_name("station.json")
GROUPS = ("gate_1", "gate_2", "bypass")
STATES = ("open", "blocked", "unknown")


def load_station():
    return json.loads(STATION.read_text(encoding="utf-8"))


def shortest(station, states, allow_unknown):
    """Dijkstra on the undirected graph with only the allowed links."""
    graph = {node: [] for node in station["coordinates_m"]}
    for link in station["links"]:
        state = states[link["group"]]
        length = link["length_m"]
        if not isinstance(length, int) or length <= 0:
            raise ValueError("Expected a positive integer length in metres.")
        if state == "open" or (allow_unknown and state == "unknown"):
            a, b = link["from"], link["to"]
            graph[a].append((b, length))
            graph[b].append((a, length))

    start, end = station["origin"], station["destination"]
    queue = [(0, (start,))]
    best = {start: 0}
    while queue:
        distance, route = heappop(queue)
        node = route[-1]
        if distance != best[node]:
            continue
        if node == end:
            return distance, list(route)
        for neighbor, length in graph[node]:
            cost = distance + length
            if cost < best.get(neighbor, float("inf")):
                best[neighbor] = cost
                heappush(queue, (cost, route + (neighbor,)))
    return None, []


def solve(station, states):
    """Bound the shortest distance for one visit, keeping the map fixed."""
    if set(states) != set(GROUPS) or any(s not in STATES for s in states.values()):
        raise ValueError(f"Supply exactly {GROUPS} with states from {STATES}.")
    lower, possible = shortest(station, states, allow_unknown=True)
    upper, confirmed = shortest(station, states, allow_unknown=False)
    if lower is None:
        status = "impossible"
    elif lower == upper:
        status = "exact"
    else:
        status = "unknown"
    return {"status": status, "lower_m": lower, "upper_m": upper,
            "possible_path": possible, "confirmed_path": confirmed}


def assess(station, observations):
    """Retain the evidence for every state, including blocked alternatives."""
    for obs in observations.values():
        if obs["state"] != "unknown" and not obs["frames"]:
            raise ValueError("An open or blocked assertion needs a frame label.")
    result = solve(station, {g: obs["state"] for g, obs in observations.items()})
    return {"evidence": observations, **result}


def examples(station):
    a, b = (station["visits"][k] for k in ("A", "B"))
    # Deliberately flawed control. Take an open report regardless of visit.
    rank = {"open": 0, "unknown": 1, "blocked": 2}
    pooled = {g: min((a[g], b[g]), key=lambda item: rank[item["state"]])
              for g in GROUPS}
    # Preserve the frame labels to make reassignment visible.
    swapped_a = {**a, "gate_2": b["gate_2"]}
    swapped_b = {**b, "gate_2": a["gate_2"]}
    hidden = {**b, "gate_1": {"state": "unknown", "frames": []}}
    cases = {"visit_A": a, "visit_B": b, "pooled_control": pooled,
             "swap_gate_2_A": swapped_a, "swap_gate_2_B": swapped_b,
             "hide_gate_1_B": hidden}
    return {name: assess(station, obs) for name, obs in cases.items()}


def reference(values):
    """Independent check by completing unknowns and testing both corridors."""
    choices = [("open", "blocked") if s == "unknown" else (s,) for s in values]
    distances = []
    for first, second, bypass in product(*choices):
        if first == second == "open":
            distances.append(24)
        elif bypass == "open":
            distances.append(40)
        else:
            distances.append(float("inf"))
    low, high = min(distances), max(distances)
    if low == float("inf"):
        return "impossible", None, None
    status = "exact" if low == high else "unknown"
    return status, low, None if high == float("inf") else high


def audit(station):
    """Treat the three bypass links as one corridor for this test."""
    counts = Counter()
    for values in product(STATES, repeat=3):
        states = dict(zip(GROUPS, values))
        result = solve(station, states)
        actual = result["status"], result["lower_m"], result["upper_m"]
        expected = reference(values)
        if actual != expected:
            raise AssertionError(f"{states} yielded {actual}, expected {expected}")
        counts[result["status"]] += 1
    return dict(counts)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--states", nargs=3, choices=STATES,
                        metavar=("GATE_1", "GATE_2", "BYPASS"),
                        help="Check one illustrative visit using open, blocked or unknown.")
    parser.add_argument("--json", action="store_true", help="Include paths and frame labels.")
    args = parser.parse_args()
    station = load_station()
    if args.states:
        print(json.dumps(solve(station, dict(zip(GROUPS, args.states))), indent=2))
        return
    cases = examples(station)
    counts = audit(station)
    if args.json:
        print(json.dumps({"synthetic": True, "cases": cases, "audit": counts}, indent=2))
        return
    print("Synthetic station, E to P. A dash means no path in that graph.")
    print("The pooled control deliberately combines incompatible visits.")
    print(f"{'Case':20} {'Status':12} {'Lower (m)':>10} {'Upper (m)':>10}  Confirmed path")
    for name, case in cases.items():
        low, high = (case[k] if case[k] is not None else "-" for k in ("lower_m", "upper_m"))
        route = " -> ".join(case["confirmed_path"]) or "-"
        print(f"{name:20} {case['status']:12} {low:>10} {high:>10}  {route}")
    print(f"{sum(counts.values())} synthetic cases checked against all completions: {counts}")


if __name__ == "__main__":
    main()
