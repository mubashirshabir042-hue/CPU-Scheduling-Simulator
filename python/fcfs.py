"""
fcfs.py - First Come First Serve (FCFS)

The process that arrives first gets the CPU first and keeps it until it
finishes. (FCFS can never preempt: a newer process always arrived later, so
it never has a better claim than the running one.)

Tie-break: same arrival time -> lower process number first.
Run on its own:  python fcfs.py
"""

from common import add_segment, read_processes, show_report


def fcfs(processes):
    gantt, completion = [], {}
    time = 0
    # sort WHOLE process records (not just one column) by arrival, then pid
    for p in sorted(processes, key=lambda x: (x["at"], x["pid"])):
        if time < p["at"]:                         # CPU idle until it arrives
            add_segment(gantt, "Idle", time, p["at"])
            time = p["at"]
        add_segment(gantt, f"P{p['pid']}", time, time + p["bt"])
        time += p["bt"]
        completion[p["pid"]] = time
    return gantt, completion


def run():
    processes = read_processes()
    gantt, completion = fcfs(processes)
    show_report("FCFS", processes, gantt, completion)


if __name__ == "__main__":
    run()
