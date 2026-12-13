"""
Independent verification of the CPU scheduling implementations.

The reference simulator below is written from scratch, tick by tick, and does
not share code with python/ or web/. Run from the project folder:   python tests/verify_algorithms.py
(Node.js is needed to check the web app; `npm install` is not)

It also checks the analysis layer (web/src/algorithms/analysis.js): the
rank, verdict and recommendation in the comments section and every metric
and winner in the two-algorithm comparison are recomputed independently.

Every case is run through:
    reference  vs  python/*.py  vs  web/src/algorithms/*.js
and must give the same Gantt chart, completion times and averages.
"""
import json
import os
import random
import subprocess
import sys
import tempfile
from collections import deque

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(ROOT, "python"))
import fcfs as py_fcfs          # noqa: E402
import sjf as py_sjf            # noqa: E402
import priority as py_priority  # noqa: E402
import round_robin as py_rr     # noqa: E402
from common import compute_metrics  # noqa: E402


# ---------------- reference: one tick at a time ----------------
def ref(algo, procs, q):
    n = len(procs)
    rem = {p["pid"]: p["bt"] for p in procs}
    at = {p["pid"]: p["at"] for p in procs}
    pr = {p["pid"]: p["priority"] for p in procs}
    timeline = []                      # what ran in [t, t+1)
    ct = {}
    t = 0
    cur = None                         # running process (FCFS / RR)
    slice_used = 0
    queue = deque()
    arrived = set()

    def admit(time):
        for p in sorted(procs, key=lambda x: (x["at"], x["pid"])):
            if p["at"] <= time and p["pid"] not in arrived:
                arrived.add(p["pid"])
                queue.append(p["pid"])

    while len(ct) < n:
        admit(t)
        ready = [pid for pid in arrived if rem[pid] > 0]
        if algo == "fcfs":
            if cur is None or rem[cur] == 0:
                cur = min(ready, key=lambda x: (at[x], x)) if ready else None
            pick = cur
        elif algo == "sjf":
            pick = min(ready, key=lambda x: (rem[x], at[x], x)) if ready else None
        elif algo == "priority":
            pick = min(ready, key=lambda x: (pr[x], at[x], x)) if ready else None
        else:  # rr
            if cur is None:
                cur = queue.popleft() if queue else None
                slice_used = 0
            pick = cur

        timeline.append(pick)
        if pick is not None:
            rem[pick] -= 1
            slice_used += 1
        t += 1
        if pick is not None and rem[pick] == 0:
            ct[pick] = t
            if algo == "rr":
                cur = None
        if algo == "rr" and cur is not None and slice_used == q:
            admit(t)                    # arrivals join before the preempted one
            queue.append(cur)
            cur = None

    # compress timeline into gantt
    gantt = []
    for i, pid in enumerate(timeline):
        label = "Idle" if pid is None else f"P{pid}"
        if gantt and gantt[-1][0] == label and gantt[-1][2] == i:
            gantt[-1][2] = i + 1
        else:
            gantt.append([label, i, i + 1])
    # leading idle ticks: the implementations start the chart at 0 too
    return gantt, ct


def py_run(algo, procs, q):
    f = {"fcfs": py_fcfs.fcfs, "sjf": py_sjf.sjf, "priority": py_priority.priority}
    g, c = f[algo](procs) if algo != "rr" else py_rr.round_robin(procs, q)
    return [list(x) for x in g], c


def check_invariants(procs, gantt, ct, tag):
    errs = []
    t = 0
    ran = {p["pid"]: 0 for p in procs}
    for label, s, e in gantt:
        if s != t:
            errs.append(f"{tag}: gap/overlap at {t} vs {s}")
        if e <= s:
            errs.append(f"{tag}: empty block {label} {s}-{e}")
        if label != "Idle":
            pid = int(label[1:])
            p = next(p for p in procs if p["pid"] == pid)
            if s < p["at"]:
                errs.append(f"{tag}: P{pid} runs at {s} before arrival {p['at']}")
            ran[pid] += e - s
        t = e
    for p in procs:
        if ran[p["pid"]] != p["bt"]:
            errs.append(f"{tag}: P{p['pid']} ran {ran[p['pid']]} != bt {p['bt']}")
        if ct[p["pid"]] - p["at"] - p["bt"] < 0:
            errs.append(f"{tag}: negative WT for P{p['pid']}")
    return errs


def avgs(procs, ct):
    _, wt, tat = compute_metrics(procs, ct)
    return wt, tat


# ---------------- test cases ----------------
cases = []


def add(name, rows, q=2, expect=None):
    procs = [{"pid": i + 1, "at": a, "bt": b, "priority": p} for i, (a, b, p) in enumerate(rows)]
    cases.append({"name": name, "procs": procs, "q": q, "expect": expect or {}})


# textbook examples with published answers (avg WT, avg TAT)
add("Silberschatz SRTF", [(0, 8, 3), (1, 4, 1), (2, 9, 4), (3, 5, 2)], 2,
    {"sjf": (6.5, 13.0), "fcfs": (8.75, 15.25)})
add("Silberschatz FCFS 24/3/3", [(0, 24, 1), (0, 3, 1), (0, 3, 1)], 4,
    {"fcfs": (17.0, 27.0), "rr": (17 / 3, 47 / 3)})
add("Silberschatz RR q=4", [(0, 24, 3), (0, 3, 1), (0, 3, 4)], 4, {"rr": (17 / 3, 47 / 3)})
# preemptive priority: P1(0,10,3) P2(2,4,1) P3(4,2,2): P1 0-2, P2 2-6, P3 6-8, P1 8-16
add("Priority preempt", [(0, 10, 3), (2, 4, 1), (4, 2, 2)], 2, {"priority": ((6 + 0 + 2) / 3, (16 + 4 + 4) / 3)})
# edge cases
add("single process", [(0, 5, 1)])
add("single late process", [(7, 3, 1)])
add("idle gaps", [(3, 2, 1), (8, 1, 2), (20, 4, 1)])
add("all arrive together", [(0, 4, 2), (0, 4, 2), (0, 4, 2)])
add("same arrival + same burst ties", [(2, 3, 1), (2, 3, 1), (0, 1, 5)])
add("burst 1 everywhere", [(0, 1, 3), (0, 1, 2), (1, 1, 1), (1, 1, 1)])
add("input not sorted by AT", [(6, 2, 2), (0, 3, 3), (2, 5, 1), (1, 1, 4)])
add("RR q larger than bursts", [(0, 3, 1), (1, 2, 1), (2, 1, 1)], 10)
add("RR q=1", [(0, 5, 1), (1, 3, 1), (2, 1, 1), (3, 2, 1), (4, 3, 1)], 1)
add("RR arrival exactly at quantum end", [(0, 4, 1), (2, 2, 1), (4, 3, 1)], 2)
add("priority equals ties", [(0, 5, 2), (1, 3, 2), (2, 2, 1), (3, 4, 2)])
add("big values", [(0, 120, 3), (50, 300, 1), (60, 5, 2), (500, 10, 0)], 25)
add("12 processes", [(i * 2 % 7, (i * 5) % 9 + 1, i % 4) for i in range(12)], 3)

rng = random.Random(203)
for k in range(3000):
    n = rng.randint(1, 12)
    rows = [(rng.randint(0, rng.choice([3, 10, 30])), rng.randint(1, rng.choice([3, 10, 20])), rng.randint(0, 5))
            for _ in range(n)]
    add(f"random #{k}", rows, rng.randint(1, 6))

with tempfile.TemporaryDirectory() as tmp:
    cases_file = os.path.join(tmp, "cases.json")
    with open(cases_file, "w") as f:
        json.dump(cases, f)
    js = json.loads(subprocess.run(
        ["node", os.path.join(HERE, "run_js.mjs"), os.path.join(ROOT, "web", "src"), cases_file],
        capture_output=True, text=True, check=True).stdout)

failures = []
checked = 0
for c, jres in zip(cases, js):
    procs = c["procs"]
    for algo in ("fcfs", "sjf", "priority", "rr"):
        checked += 1
        rg, rct = ref(algo, procs, c["q"])
        pg, pct = py_run(algo, procs, c["q"])
        jg, jct = jres[algo]["gantt"], {int(k): v for k, v in jres[algo]["ct"].items()}
        tag = f"[{c['name']}] {algo}"
        if pg != rg:
            failures.append(f"{tag}: python gantt {pg} != reference {rg}")
        if jg != rg:
            failures.append(f"{tag}: JS gantt {jg} != reference {rg}")
        if pct != rct or jct != rct:
            failures.append(f"{tag}: CT ref {rct} py {pct} js {jct}")
        failures += check_invariants(procs, pg, pct, tag + " py")
        wt, tat = avgs(procs, rct)
        if abs(jres[algo]["avgWt"] - wt) > 1e-9 or abs(jres[algo]["avgTat"] - tat) > 1e-9:
            failures.append(f"{tag}: JS averages {jres[algo]['avgWt']},{jres[algo]['avgTat']} != {wt},{tat}")
        if algo in c["expect"]:
            ew, et = c["expect"][algo]
            if abs(wt - ew) > 1e-6 or abs(tat - et) > 1e-6:
                failures.append(f"{tag}: textbook expects WT {ew:.2f} TAT {et:.2f}, got {wt:.2f} {tat:.2f}")

# ---------------- analysis layer (comments + 2-algorithm comparison) ----------------
EPS = 1e-9
ALGOS = ("fcfs", "sjf", "priority", "rr")
analysis_checks = 0


def ref_metrics(procs, gantt, ct):
    rows = []
    for p in procs:
        first = next(s for label, s, e in gantt if label == f"P{p['pid']}")
        tat = ct[p["pid"]] - p["at"]
        rows.append({"pid": p["pid"], "tat": tat, "wt": tat - p["bt"], "rt": first - p["at"]})
    n = len(rows)
    makespan = gantt[-1][2]
    idle = sum(e - s for label, s, e in gantt if label == "Idle")
    switches = sum(1 for i in range(1, len(gantt)) if gantt[i][0] != "Idle" and gantt[i - 1][0] != "Idle")
    return {
        "avgTat": sum(r["tat"] for r in rows) / n, "avgWt": sum(r["wt"] for r in rows) / n,
        "avgRt": sum(r["rt"] for r in rows) / n, "maxWt": max(r["wt"] for r in rows),
        "makespan": makespan, "contextSwitches": switches,
        "utilization": (makespan - gantt[0][1] - idle) / makespan * 100, "rows": rows,
    }


for c, jres in zip(cases, js):
    procs = c["procs"]
    M = {a: ref_metrics(procs, *ref(a, procs, c["q"])) for a in ALGOS}
    tag0 = f"[{c['name']}]"
    # SRTF is optimal for average waiting time
    for a in ALGOS:
        if M["sjf"]["avgWt"] > M[a]["avgWt"] + EPS:
            failures.append(f"{tag0}: SJF avg WT {M['sjf']['avgWt']} > {a} {M[a]['avgWt']}")
    for set_name, ids in (("all", ALGOS), ("noPri", ("fcfs", "sjf", "rr"))):
        an = jres["analysis"][set_name]
        best_tat = min(M[a]["avgTat"] for a in ids)
        tied = [a for a in ids if M[a]["avgTat"] - best_tat <= EPS]
        best_rt = min(M[a]["avgRt"] for a in tied)
        exp_rec = [a for a in tied if M[a]["avgRt"] - best_rt <= EPS]
        analysis_checks += 1
        if an["rec"] != exp_rec:
            failures.append(f"{tag0} {set_name}: recommended {an['rec']} != {exp_rec}")
        for a in ids:
            cm = an["comments"][a]
            analysis_checks += 1
            exp_rank = 1 + sum(1 for b in ids if M[b]["avgTat"] < M[a]["avgTat"] - EPS)
            gap = (M[a]["avgTat"] - best_tat) / best_tat
            exp_v = "Recommended" if gap <= EPS else "Suitable" if gap <= 0.1 else "Not recommended"
            if (cm["rank"], cm["of"], cm["verdict"]) != (exp_rank, len(ids), exp_v):
                failures.append(f"{tag0} {set_name} {a}: rank/verdict {cm['rank']}/{cm['of']} {cm['verdict']} != {exp_rank}/{len(ids)} {exp_v}")
            for bad in ("NaN", "undefined", "Infinity", "null"):
                if bad in cm["text"]:
                    failures.append(f"{tag0} {a}: comment contains {bad}: {cm['text'][:120]}")
        for pr in an["pairs"]:
            analysis_checks += 1
            A, B = M[pr["a"]], M[pr["b"]]
            for key, va, vb, win in pr["metrics"]:
                ea, eb = A[key], B[key]
                if abs(va - ea) > 1e-9 or abs(vb - eb) > 1e-9:
                    failures.append(f"{tag0} {pr['a']} vs {pr['b']} {key}: {va},{vb} != {ea},{eb}")
                hi = key == "utilization"
                ew = "tie" if abs(ea - eb) <= EPS else ("a" if (ea > eb if hi else ea < eb) else "b")
                if win != ew:
                    failures.append(f"{tag0} {pr['a']} vs {pr['b']} {key}: winner {win} != {ew}")
            ew = "tie" if abs(A["avgTat"] - B["avgTat"]) <= EPS else ("a" if A["avgTat"] < B["avgTat"] else "b")
            if ew == "tie":
                ew = "tie" if abs(A["avgRt"] - B["avgRt"]) <= EPS else ("a" if A["avgRt"] < B["avgRt"] else "b")
            if pr["overall"] != ew:
                failures.append(f"{tag0} {pr['a']} vs {pr['b']}: overall {pr['overall']} != {ew}")
            for pid, ta, tb, w in pr["per"]:
                ra = next(r for r in A["rows"] if r["pid"] == pid)["tat"]
                rb = next(r for r in B["rows"] if r["pid"] == pid)["tat"]
                if (ta, tb) != (ra, rb) or w != ("tie" if ra == rb else "a" if ra < rb else "b"):
                    failures.append(f"{tag0} {pr['a']} vs {pr['b']} P{pid}: per-process mismatch")
            for bad in ("NaN", "undefined", "Infinity"):
                if bad in pr["summary"]:
                    failures.append(f"{tag0} compare summary contains {bad}")

print(f"cases: {len(cases)}  algorithm runs checked: {checked}  analysis checks: {analysis_checks}")
textbook = [c for c in cases if c["expect"]]
for c in textbook:
    for algo, (ew, et) in c["expect"].items():
        rg, rct = ref(algo, c["procs"], c["q"])
        wt, tat = avgs(c["procs"], rct)
        print(f"  textbook {c['name']:<26} {algo:<8} expected WT {ew:6.2f} TAT {et:6.2f}  got WT {wt:6.2f} TAT {tat:6.2f}")
print(f"failures: {len(failures)}")
for f in failures[:25]:
    print("  " + f)
print("ALL CHECKS PASSED" if not failures else "SOME CHECKS FAILED")
sys.exit(1 if failures else 0)
