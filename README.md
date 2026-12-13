# CPU-Scheduling-Simulator

The CPU Scheduling Simulator is an interactive, user-friendly application developed to demonstrate and visualize different CPU scheduling algorithms used in Operating Systems. The main purpose of this project is to help users understand how the CPU manages and executes multiple processes using different scheduling techniques.

**Operating Systems (CSC203) · Assignment No 01**

Four CPU scheduling algorithms, each in its own file, with a Gantt chart,
Average Waiting Time and Average Turn Around Time.

| # | Algorithm | Python | React (JS) |
|---|-----------|--------|------------|
| 1 | FCFS | `python/fcfs.py` | `web/src/algorithms/fcfs.js` |
| 2 | SJF, preemptive (SRTF) | `python/sjf.py` | `web/src/algorithms/sjf.js` |
| 3 | Priority, preemptive (lower number = higher priority) | `python/priority.py` | `web/src/algorithms/priority.js` |
| 4 | Round Robin (time quantum) | `python/round_robin.py` | `web/src/algorithms/roundRobin.js` |
| | Shared input, Gantt chart, averages | `python/common.py` | `web/src/algorithms/common.js` |
| | Menu: Step 1 to Step 7 | `python/main.py` | `web/src/App.jsx` |

Formulas: **TAT = CT − AT** and **WT = TAT − BT**.
Ties go to the earlier arrival, then to the lower process number.

## 1. Console program (follows the PDF steps)

```powershell
cd python
python main.py
```

Each algorithm also runs on its own, for example `python sjf.py`.
For the graphical Gantt chart window, install matplotlib with `pip install matplotlib`.
Without it, the program still prints a text Gantt chart.

## 2. Web app (React + Vite)

```powershell
cd web
npm install
npm run dev
```

Then open http://localhost:5173. This uses `npm run dev`, which reloads the page every time you save a file.

To build the production version and serve it, use:

```powershell
npm start
```

Features:

* Algorithm cards, with keyboard keys 1–4.
* A process editor with validation, plus sample and random data.
* An animated Gantt chart with play and a timeline scrubber. It shows the live CPU, waiting, not-arrived and completed processes.
* Avg WT and Avg TAT with their working, a per-process table (CT, TAT, WT, RT), CPU utilization and throughput.
* A comparison of all algorithms on the same input.
* A comments section after every run, written from your input. It shows the speed rank, how much slower the algorithm is than the best one, and a verdict: Recommended, Suitable, or Not recommended (more than 10% slower than the best). It also notes the convoy effect, starvation risk, the effect of the quantum size and idle CPU time, and says which algorithm is recommended for this input.
* An optional extra that is not part of the assignment: **Compare two algorithms**. Pick any two of FCFS, SJF, Priority and Round Robin. You get both Gantt charts on the same time scale, 7 metrics with the winner of each, a per-process TAT comparison and an overall verdict.
* The "Run another algorithm? (Y/N)" step. Y goes back to step 1 and N ends the program.

## 3. Verify the calculations

```powershell
python tests/verify_algorithms.py
```

This runs 3,017 inputs through all four algorithms and also checks the comments and the comparison logic (81,000+ checks): textbook examples, edge cases and 3,000 random inputs. A separate tick-by-tick reference simulator checks the results, so the test does not reuse the code it is checking. The Python code (`python/`) and the web code (`web/src/algorithms/`) must both give the same Gantt chart, completion times and averages as the reference. The script prints `ALL CHECKS PASSED` when they do. It needs Node.js for the web part.

## Sample check (P1–P4, AT 0/1/2/3, BT 8/4/9/5, PR 3/1/4/2)

| Algorithm | Avg WT | Avg TAT |
|-----------|--------|---------|
| FCFS | 8.75 | 15.25 |
| SJF (SRTF) | 6.50 | 13.00 |
| Priority | 6.50 | 13.00 |
| Round Robin (q = 2) | 12.75 | 19.25 |
