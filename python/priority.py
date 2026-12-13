"""
priority.py - Priority Scheduling, PREEMPTIVE

Each process has a priority number. LOWER number = HIGHER priority.
At every time unit the CPU runs the arrived process with the highest
priority; a newly arrived higher-priority process preempts the running one.

Tie-break: same priority -> earlier arrival -> lower process number.
Run on its own:  python priority.py
"""

from common import add_segment, read_processes, show_report


def priority(processes):
    remaining = {p["pid"]: p["bt"] for p in processes}
    gantt, completion = [], {}
    time = 0

    while len(completion) < len(processes):
        ready = [p for p in processes
                 if p["at"] <= time and remaining[p["pid"]] > 0]

        if not ready:                              # CPU idle -> jump ahead
            next_arrival = min(p["at"] for p in processes
                               if remaining[p["pid"]] > 0)
            add_segment(gantt, "Idle", time, next_arrival)
            time = next_arrival
            continue

        current = min(ready, key=lambda p: (p["priority"], p["at"], p["pid"]))
        add_segment(gantt, f"P{current['pid']}", time, time + 1)   # run 1 unit
        remaining[current["pid"]] -= 1
        time += 1

        if remaining[current["pid"]] == 0:
            completion[current["pid"]] = time

    return gantt, completion


def run():
    processes = read_processes(need_priority=True)
    gantt, completion = priority(processes)
    show_report("Priority (Preemptive)", processes, gantt, completion,
                show_priority=True)


if __name__ == "__main__":
    run()
