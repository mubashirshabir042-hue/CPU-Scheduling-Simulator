"""
common.py - helpers shared by every scheduling algorithm.

    * input helpers          (Step 3 / Step 4 of the assignment)
    * Gantt chart helpers    (Step 5)
    * result table + averages (Step 5: Avg WT and Avg TAT)

Formulas
    Turn Around Time (TAT) = Completion Time - Arrival Time
    Waiting Time     (WT)  = Turn Around Time - Burst Time

Every algorithm module returns   (gantt, completion)
    gantt      = [(label, start, end), ...]   label = "P1", "P2", ... or "Idle"
    completion = {pid: completion_time}
"""

try:
    import matplotlib.pyplot as plt
    HAS_MATPLOTLIB = True
except ImportError:              # program still works with the text chart
    HAS_MATPLOTLIB = False


# ----------------------------------------------------------------------------
# Input helpers
# ----------------------------------------------------------------------------
def read_int(prompt, minimum=0):
    """Keep asking until the user types a whole number >= minimum."""
    while True:
        try:
            value = int(input(prompt))
        except ValueError:
            print("  Invalid input, please enter a whole number.")
            continue
        if value < minimum:
            print(f"  Please enter a number >= {minimum}.")
            continue
        return value


def read_processes(need_priority=False):
    """Step 3: how many processes?  Step 4: Arrival Time and Burst Time."""
    n = read_int("How many Processes are in the system? ", minimum=1)
    processes = []
    for i in range(n):
        pid = i + 1
        print(f"\nProcess P{pid}")
        p = {
            "pid": pid,
            "at": read_int(f"  Enter Arrival Time for P{pid}: ", 0),
            "bt": read_int(f"  Enter Burst Time   for P{pid}: ", 1),
        }
        if need_priority:
            p["priority"] = read_int(
                f"  Enter Priority     for P{pid} (lower number = higher priority): ", 0)
        processes.append(p)
    return processes


# ----------------------------------------------------------------------------
# Gantt chart helpers
# ----------------------------------------------------------------------------
def add_segment(gantt, label, start, end):
    """Append a block to the Gantt chart. If the same process (or Idle)
    simply continues, extend the previous block instead of adding a new one."""
    if gantt and gantt[-1][0] == label and gantt[-1][2] == start:
        gantt[-1] = (label, gantt[-1][1], end)
    else:
        gantt.append((label, start, end))


def print_gantt(gantt):
    """Text Gantt chart, works in any terminal."""
    print("\nGantt Chart:")
    widths = [max(len(label), 2 * (end - start)) + 2 for label, start, end in gantt]
    border = "+" + "+".join("-" * w for w in widths) + "+"
    labels = "|" + "|".join(label.center(w)
                            for (label, _, _), w in zip(gantt, widths)) + "|"
    timeline = str(gantt[0][1])
    for (_, _, end), w in zip(gantt, widths):
        timeline += str(end).rjust(w + 1)
    print(border)
    print(labels)
    print(border)
    print(timeline)


def plot_gantt(gantt, title):
    """Graphical Gantt chart (needs matplotlib). Skipped if not installed."""
    if not HAS_MATPLOTLIB:
        print("(matplotlib not installed - graphical Gantt chart skipped)")
        return
    fig, ax = plt.subplots(figsize=(max(8, gantt[-1][2] * 0.6), 2.5))
    palette = plt.get_cmap("tab10")
    for label, start, end in gantt:
        if label == "Idle":
            color, text_color = "#d9d9d9", "black"
        else:
            color, text_color = palette((int(label[1:]) - 1) % 10), "white"
        ax.barh(0, end - start, left=start, color=color,
                edgecolor="black", height=0.6)
        ax.text((start + end) / 2, 0, label, ha="center", va="center",
                color=text_color, fontweight="bold")
    ax.set_xticks(sorted({s for _, s, _ in gantt} | {e for _, _, e in gantt}))
    ax.set_yticks([])
    ax.set_xlabel("Time")
    ax.set_title(f"Gantt Chart - {title}")
    ax.xaxis.grid(True, alpha=0.4)
    plt.tight_layout()
    print("\n>> The Gantt chart opened in a new window. Close it to continue ...")
    plt.show()


# ----------------------------------------------------------------------------
# Results
# ----------------------------------------------------------------------------
def compute_metrics(processes, completion):
    """Return (rows, avg_wt, avg_tat). Each row adds ct, tat, wt to the process."""
    rows = []
    for p in sorted(processes, key=lambda x: x["pid"]):
        ct = completion[p["pid"]]
        tat = ct - p["at"]
        wt = tat - p["bt"]
        rows.append({**p, "ct": ct, "tat": tat, "wt": wt})
    n = len(rows)
    avg_wt = sum(r["wt"] for r in rows) / n
    avg_tat = sum(r["tat"] for r in rows) / n
    return rows, avg_wt, avg_tat


def print_results(processes, completion, show_priority=False):
    rows, avg_wt, avg_tat = compute_metrics(processes, completion)

    header = f"{'Process':<9}{'AT':>5}{'BT':>5}"
    if show_priority:
        header += f"{'PR':>5}"
    header += f"{'CT':>6}{'TAT':>6}{'WT':>6}"
    print("\n" + header)
    print("-" * len(header))
    for r in rows:
        line = f"{'P' + str(r['pid']):<9}{r['at']:>5}{r['bt']:>5}"
        if show_priority:
            line += f"{r['priority']:>5}"
        line += f"{r['ct']:>6}{r['tat']:>6}{r['wt']:>6}"
        print(line)
    print("-" * len(header))

    n = len(rows)
    total_wt = sum(r["wt"] for r in rows)
    total_tat = sum(r["tat"] for r in rows)
    print(f"Average Waiting Time of System     = {total_wt}/{n} = {avg_wt:.2f}")
    print(f"Average Turn Around Time of System = {total_tat}/{n} = {avg_tat:.2f}")
    print("(CT = Completion Time, TAT = CT - AT, WT = TAT - BT)")


def show_report(title, processes, gantt, completion, show_priority=False, plot=True):
    """Step 5 in one call: text Gantt chart, table, averages, graphical chart."""
    print(f"\n===== {title} =====")
    print_gantt(gantt)
    print_results(processes, completion, show_priority)
    if plot:
        plot_gantt(gantt, title)
