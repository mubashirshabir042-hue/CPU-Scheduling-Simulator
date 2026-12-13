"""
round_robin.py - Round Robin, PREEMPTIVE with a time quantum

Processes wait in a FIFO ready queue. Each one runs for at most one time
quantum; if it still needs CPU time it goes to the BACK of the queue.

Queue rule: processes that arrive while another one is running join the
queue BEFORE the preempted process is put back at the tail.
Run on its own:  python round_robin.py
"""

from collections import deque

from common import add_segment, read_int, read_processes, show_report


def round_robin(processes, quantum):
    order = sorted(processes, key=lambda x: (x["at"], x["pid"]))
    remaining = {p["pid"]: p["bt"] for p in processes}
    gantt, completion = [], {}
    queue = deque()
    time, idx, n = 0, 0, len(order)

    def admit_arrivals():
        nonlocal idx
        while idx < n and order[idx]["at"] <= time:
            queue.append(order[idx])
            idx += 1

    admit_arrivals()
    while len(completion) < n:
        if not queue:                              # CPU idle -> next arrival
            add_segment(gantt, "Idle", time, order[idx]["at"])
            time = order[idx]["at"]
            admit_arrivals()
            continue

        p = queue.popleft()
        run_for = min(quantum, remaining[p["pid"]])
        add_segment(gantt, f"P{p['pid']}", time, time + run_for)
        time += run_for
        remaining[p["pid"]] -= run_for

        admit_arrivals()                           # new arrivals first ...
        if remaining[p["pid"]] > 0:
            queue.append(p)                        # ... then p goes to the back
        else:
            completion[p["pid"]] = time

    return gantt, completion


def run():
    processes = read_processes()
    quantum = read_int("\nEnter Time Quantum: ", minimum=1)
    gantt, completion = round_robin(processes, quantum)
    show_report(f"Round Robin (q = {quantum})", processes, gantt, completion)


if __name__ == "__main__":
    run()
