"""Find an optimal turn sequence and when each turn becomes unavoidable.

The state graph is layered by instruction index. Only positive directed links
in the supplied map are considered. No answer key or video files are used.
"""
import argparse
import json
from fractions import Fraction
from pathlib import Path
from typing import NamedTuple

from route_solver import advance, load, prepare


class Best(NamedTuple):
    score: Fraction
    prefix: int
    tied: bool  # More than one distinct answer prefix achieves this score.


def merge(old, new):
    """Retain one highest-scoring prefix and track ties between answers."""
    if old is None or new.score > old.score:
        return new
    if old.score > new.score:
        return old
    return Best(old.score, old.prefix, old.tied or new.tied or old.prefix != new.prefix)


def diagnose(data):
    links, labels, start, heading, goal, steps, choices = prepare(data)
    frontier = {(start, heading): Best(Fraction(1), 0, False)}
    layers = []
    # Intern shared answer prefixes. Different physical paths can spell the
    # very same sequence, so counting complete paths would overstate ambiguity.
    parents = [None]
    ids = {}

    def extend(prefix, action):
        key = (prefix, action)
        if key not in ids:
            ids[key] = len(parents)
            parents.append(key)
        return ids[key]

    for step, actions in zip(steps, choices):
        following = {}
        transitions = []
        for state, best in frontier.items():
            for action in actions:
                for other, h, weight in advance(links, labels, *state, action, step):
                    dst = (other, h)
                    # Keep every viable transition for the backward analysis,
                    # including those losing the maximum-score comparison.
                    transitions.append((state, action, dst))
                    prefix = extend(best.prefix, action) if 'slot' in step else best.prefix
                    candidate = Best(best.score * weight, prefix, best.tied)
                    following[dst] = merge(following.get(dst), candidate)
        layers.append(transitions)
        frontier = following

    # Final destination is checked separately, after instruction n.
    end = len(steps) + 1
    winner = None
    horizon = {}
    for state, best in frontier.items():
        if state[0] in labels[goal]:
            horizon[state] = end
            winner = merge(winner, best)
        else:
            horizon[state] = end - 1

    # At layer k, horizon[v] is the last instruction through which a walk
    # ending here can continue. A dead end remains viable through k itself.
    blanks = []
    for k in range(len(steps), 0, -1):
        previous, through = {}, {}
        for src, action, dst in layers[k-1]:
            last = horizon.get(dst, k)
            previous[src] = max(last, previous.get(src, k))
            through[action] = max(last, through.get(action, k))
        if 'slot' in steps[k-1]:
            possible = [a for a in choices[k-1] if through.get(a) == end]
            fixed_at = None
            if len(possible) == 1:
                last_rival = max((v for v in through.values() if v < end), default=k-1)
                fixed_at = last_rival + 1
            blanks.append(dict(step=k, possible=possible, fixed_at=fixed_at))
        horizon = previous

    top = None
    if winner and not winner.tied:
        top = []
        key = winner.prefix
        while key:
            key, action = parents[key]
            top.append(action)
        top.reverse()
    unique = all(len(b['possible']) == 1 for b in blanks)
    return dict(source=data['source'],
                status='unsupported' if not winner else 'ambiguous' if winner.tied else 'resolved',
                top_sequence=top, top_score=float(winner.score) if winner else None,
                support='none' if not winner else 'unique' if unique else 'multiple',
                goal_step=end, blanks=blanks[::-1])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("file", nargs="?", type=Path, default=Path(__file__).with_name("example.json"))
    args = parser.parse_args()
    try:
        print(json.dumps(diagnose(load(args.file)), indent=2))
    except (OSError, KeyError, ValueError, TypeError) as err:
        parser.error(str(err))
