"""Independent replication of the synthetic reading-room experiment.

Run python verify_profiles.py for a standard-library-only reproduction.
Add --compare to also run experiment.cjs in a temporary directory, compare
all profile records and aggregates, and check each axial depth sample.
Add --diagnostics for the error decomposition and a simple geometric rule.
The geometry, cameras and profile grid are specified here independently.
Units are cm in the scene and mm for 96 by 64 depth images.
"""
import argparse
import collections
import functools
import itertools
import json
import math
import pathlib
import subprocess
import tempfile

WORLDS = tuple(range(8))
CAMERAS = (
    ((710, 155, 130), (550, 160, 50), 27),
    ((455, 235, 150), (495, 365, 60), 40),
    ((640, 122, 150), (643, 215, 65), 42),
    ((660, 158, 160), (620, 40, 120), 43),
)
WIDE = (*CAMERAS[0][:2], 90)
WEST = ((45, 155, 145), (560, 165, 65), 90)
PARAMS = ("tw", "gw", "x", "y", "dest", "slack")
LEVELS = ((60, 70, 80), (50, 60, 70), (470, 490, 510),
          (225, 230, 245, 275), (630, 640), (0, 1))


def boxes(i, dy=0, table=160):
    """Horizontal bounds and height. Positive y points down on the plan."""
    return (
        (535, 140 + dy, 595, 190 + dy, 80),
        (50, 0, 300, 75, 110),
        (415, 0, 665 if i & 4 else 540, 60, 145),
        (100, 240, 290, 400, table),
        (315, 340, 530 if i & 1 else 445, 465, 95),
        (675, 245, 785, 445, 77),
        (615 if i & 2 else 680, 190, 720, 245, 77),
    )


def depth(i, camera, table=160):
    """Render by intersecting front faces of solids and the room boundaries."""
    origin, aim, angle = camera
    dx, dy, dz = (b-a for a, b in zip(origin, aim))
    yaw, pitch = math.atan2(dy, dx), math.atan2(dz, math.hypot(dx, dy))
    c, s, u, v = math.cos(yaw), math.sin(yaw), math.cos(pitch), math.sin(pitch)
    focal = 48 / math.tan(math.radians(angle / 2))
    faces = []
    for x, y, X, Y, z in boxes(i, table=table):
        bounds = ((x, X), (y, Y), (0, z))
        for a, (lo, hi) in enumerate(bounds):
            if lo <= origin[a] <= hi:
                continue
            plane = lo if origin[a] < lo else hi
            b, k = (a+1) % 3, (a+2) % 3
            faces.append((a, plane-origin[a], b, k, *bounds[b], *bounds[k]))
    ox, oy, oz = origin
    result = []
    for row in range(64):
        h = (31.5-row) / focal
        for col in range(96):
            w = (col-47.5) / focal
            ray = (c*(u-h*v)-s*w, s*(u-h*v)+c*w, v+h*u)
            tx, ty, tz = ray
            near = min(((800 if tx > 0 else 0)-ox)/tx if tx else math.inf,
                       ((480 if ty > 0 else 0)-oy)/ty if ty else math.inf,
                       -oz/tz if tz < 0 else math.inf)
            for a, offset, b, k, l, r, top, bottom in faces:
                if offset * ray[a] <= 0:
                    continue
                t = offset / ray[a]
                if (t < near and l <= origin[b] + t*ray[b] <= r
                        and top <= origin[k] + t*ray[k] <= bottom):
                    near = t
            result.append(math.floor(near*10 + .5))
    return result


def images():
    frames = [[depth(i, cam) for i in WORLDS] for cam in (*CAMERAS, WIDE)]
    west = [[depth(i, WEST, ht) for i in (0, 1)] for ht in (160, 78)]

    def description(stack):
        return dict(keys=[stack.index(frame) for frame in stack],
                    pixels=sum(len(set(p)) > 1 for p in zip(*stack)))

    views = list(map(description, frames))
    pair = {name: description(stack)["pixels"]
            for name, stack in zip(("west", "lowered", "shelf"), [*west, frames[1][:2]])}
    return views[:4], views[4], pair, frames + west


def intersects(a, b):
    return all(max(a[k], b[k]) < min(a[k+2], b[k+2]) for k in (0, 1))


@functools.cache
def clear_moves(i, tw):
    """A horizontal slide of at most 80 cannot clear the 700 cm target line."""
    half = tw // 2
    strip = (50-half, 150-half, 750+half, 150+half)
    fixed = boxes(i)[1:]
    if any(intersects(b, strip) for b in fixed):
        return ()
    result = []
    for dy in range(-80, 81, 5):
        if 140+dy < 150+half and 190+dy > 150-half:
            continue
        sweep = (535, 140+min(dy, 0), 595, 190+max(dy, 0))
        if not any(intersects(sweep, b) for b in fixed):
            result.append(dy)
    return tuple(sorted(result, key=abs))


@functools.cache
def forbidden(i, dy, gw):
    """All protected trips are inside this rectangle when monotone."""
    radius = gw // 2
    blocked = set()
    for l, t, r, b, _ in boxes(i, dy):
        xs = range(max(470, l-radius+5), min(645, r+radius), 5)
        ys = range(max(225, t-radius+5), min(440, b+radius), 5)
        blocked.update(itertools.product(xs, ys))
    return blocked


@functools.cache
def bends(i, dy, gw, x, y, dest):
    """Count the fewest bends on a Manhattan-length path or return infinity.

    Every unedited protected trip achieves its Manhattan lower bound, which we
    verify below. Any longer route after editing is ineligible. Only rightward
    and downward steps need examination. Grid vertices suffice because every
    forbidden rectangle is wider and taller than one step.
    """
    blocked = forbidden(i, dy, gw)
    if (x, y) in blocked or (dest, 435) in blocked:
        return math.inf
    xs = range(x, dest+1, 5)
    right, down = [math.inf]*len(xs), [math.inf]*len(xs)
    for row in range(y, 436, 5):
        for j, col in enumerate(xs):
            if (col, row) in blocked:
                right[j] = down[j] = math.inf
            elif (col, row) == (x, y):
                right[j] = down[j] = 0
            else:
                down[j] = min(down[j], right[j]+1)
                right[j] = min(right[j-1], down[j-1]+1) if j else math.inf
    return min(right[-1], down[-1])


def profile(values, views):
    tw, gw, x, y, dest, slack = values
    prior, choices, answers, violations = [], [], [], 0
    for i in WORLDS:
        before = bends(i, 0, gw, x, y, dest)
        assert math.isfinite(before), "Protected baseline requires a detour"
        prior.append(before)
        allowed = clear_moves(i, tw)
        best = {d for d in allowed if bends(i, d, gw, x, y, dest) <= before + slack}
        assert allowed and (len(allowed) == 1 or abs(allowed[0]) < abs(allowed[1])), (
            "Expected a unique target-only minimum")
        violations += allowed[0] not in best
        choices.append(best)
        cost = min(map(abs, best), default=math.inf)
        answers.append({f"0,{d}" for d in best if abs(d) == cost} or {"none"})

    def shared(group):
        return set.intersection(*(answers[i] for i in group))

    def split(group, view):
        partition = collections.defaultdict(list)
        for i in group:
            partition[view["keys"][i]].append(i)
        return [tuple(g) for g in partition.values()]

    @functools.cache
    def checks(group):
        if shared(group):
            return 0
        parts = [split(group, view) for view in views[1:]]
        return len(group) + min(sum(map(checks, p)) for p in parts if len(p) > 1)

    scores, exact, uncovered = [], [], set(WORLDS)
    for view in views:
        score = guesses = 0
        for group in split(WORLDS, view):
            if shared(group):
                score += len(group)
                uncovered.difference_update(group)
            votes = collections.Counter(a for i in group for a in answers[i])
            guesses += max(votes.values())
        scores.append(score)
        exact.append(guesses)
    common = shared(WORLDS)
    ends = shared((0, 7))
    return dict(zip(PARAMS, values), scores=scores, exact=exact, hardest=len(uncovered),
                blindWrong=violations, unsafeShortcut=bool(ends-common), common=bool(common),
                ends=bool(ends), robust=bool(set.intersection(*choices)), cost=checks(WORLDS)/8,
                optima=[sorted(a) for a in answers], guard=prior)


def summary(rows):
    def count(k):
        return sum(row[k] for row in rows)

    return dict(configs=len(rows), worlds=8*len(rows), common=count("common"),
                robust=count("robust"), endpointClaims=count("ends"),
                incorrectEndpointClaims=count("unsafeShortcut"), targetViolations=count("blindWrong"),
                certifiedByView=list(map(sum, zip(*(r["scores"] for r in rows)))),
                bestOne=sum(max(r["scores"]) for r in rows),
                blindMAP=sum(r["exact"][0] for r in rows),
                bestOneMAP=sum(max(r["exact"]) for r in rows), twoRequired=count("hardest"),
                meanQueries=count("cost")/len(rows))


def diagnostics(rows):
    """Audit the reason for target-only failures and test a two-command baseline."""
    events = collections.Counter()
    patterns = collections.Counter()
    correct = ties = 0
    for r in rows:
        tw, gw, x, y, dest, slack = (r[p] for p in PARAMS)
        rad = gw // 2
        start = (x-rad, y-rad, x+rad, y+rad)
        cheap, alternative = 10 + tw//2, -40 - tw//2
        # This rule sees only the two widths and the protected trip's start.
        covers_start = intersects(start, boxes(0, cheap)[0])
        selected = alternative if covers_start else cheap
        failures = 0
        for i, labels in enumerate(r["optima"]):
            correct += f"0,{selected}" in labels
            ties += len(labels) > 1
            if f"0,{cheap}" in labels:
                continue
            failures += 1
            after = bends(i, cheap, gw, x, y, dest)
            if covers_start:
                events["startBlocked"] += 1
            elif r["guard"][i] == 1 and after == 2 and slack == 0:
                events["sameLengthOneExtraTurn"] += 1
            else:
                events["other"] += 1
        assert failures == r["blindWrong"]
        patterns[failures] += 1
    return dict(targetErrorReasons=dict(events), profilesByFailureCount=dict(patterns),
                startRuleCorrect=correct, worlds=8*len(rows), tiedOptima=ties,
                mapByView=list(map(sum, zip(*(r["exact"] for r in rows)))))


def compare(report, cases, stacks):
    root = pathlib.Path(__file__).resolve().parent
    with tempfile.TemporaryDirectory() as work:
        output = subprocess.check_output(["node", str(root/"experiment.cjs"), "--details"],
                                         cwd=work, text=True)
        details = json.loads((pathlib.Path(work)/"profiles.json").read_text(encoding="utf-8"))
    assert len(details) == len(cases)
    for j, (ours, theirs) in enumerate(zip(cases, details)):
        assert ours == theirs, (j, ours, theirs)
    expected = json.loads(output)
    assert report == expected, {k: (v, expected[k]) for k, v in report.items() if v != expected[k]}
    js = """
        const D=require('./depth'),s=require('./reading'),c=D.cameras;
        const a=[...c,[...c[0].slice(0,2),90]].map(cam =>
            Array.from({length:8},(_,i)=>Array.from(D.render(s,i,cam))));
        for(const table of [160,78])a.push([0,1].map(i =>
            Array.from(D.render(s,i,D.west,96,64,{...D.heights,table}))));
        process.stdout.write(JSON.stringify(a));
    """
    pixels = json.loads(subprocess.check_output(["node", "-e", js], cwd=root))
    assert pixels == stacks, "Depth image mismatch"


def main():
    if not __debug__:
        raise RuntimeError("Enable Python assertions")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--compare", action="store_true", help="Run the independent Node.js comparison")
    parser.add_argument("--diagnostics", action="store_true", help="Append an error analysis")
    args = parser.parse_args()
    views, wide, pair, stacks = images()
    cases = [profile(values, views) for values in itertools.product(*LEVELS)]
    base = profile((70, 60, 490, 230, 630, 0), views)
    report = dict(pair=pair, wide=wide, views=views, base={k:v for k,v in base.items() if k not in PARAMS},
                  all=summary(cases), strict=summary([r for r in cases if r["slack"] == 0]),
                  plusOne=summary([r for r in cases if r["slack"] == 1]),
                  ambiguous=summary([r for r in cases if not r["common"]]))
    if args.compare:
        compare(report, cases, stacks)
    if args.diagnostics:
        report["diagnostics"] = diagnostics(cases)
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
