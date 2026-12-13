// Shared helpers for every scheduling algorithm (mirrors python/common.py).
//
// Each algorithm returns { gantt, completion }
//   gantt      = [{ label, pid, start, end }]   label "P1".. or "Idle" (pid null)
//   completion = { [pid]: completionTime }
//
//   Turn Around Time = Completion Time - Arrival Time
//   Waiting Time     = Turn Around Time - Burst Time

export function addSegment(gantt, pid, start, end) {
  const label = pid == null ? 'Idle' : `P${pid}`
  const last = gantt[gantt.length - 1]
  if (last && last.label === label && last.end === start) last.end = end
  else gantt.push({ label, pid, start, end })
}

export function computeMetrics(processes, completion) {
  const rows = [...processes]
    .sort((a, b) => a.pid - b.pid)
    .map((p) => {
      const ct = completion[p.pid]
      const tat = ct - p.at
      return { ...p, ct, tat, wt: tat - p.bt, rt: null }
    })
  const n = rows.length
  const totalWt = rows.reduce((s, r) => s + r.wt, 0)
  const totalTat = rows.reduce((s, r) => s + r.tat, 0)
  return { rows, totalWt, totalTat, avgWt: totalWt / n, avgTat: totalTat / n }
}

export function summarize(processes, { gantt, completion, dispatches = [] }) {
  const metrics = computeMetrics(processes, completion)
  // response time = first time on CPU - arrival
  for (const r of metrics.rows) {
    const first = gantt.find((g) => g.pid === r.pid)
    r.rt = first.start - r.at
  }
  const makespan = gantt[gantt.length - 1].end
  const start = gantt[0].start
  const idle = gantt.filter((g) => g.pid == null).reduce((s, g) => s + g.end - g.start, 0)
  const busy = makespan - start - idle
  return {
    ...metrics,
    gantt,
    dispatches,
    makespan,
    idle,
    utilization: makespan > 0 ? (busy / makespan) * 100 : 0,
    throughput: makespan > 0 ? processes.length / makespan : 0,
    avgRt: metrics.rows.reduce((s, r) => s + r.rt, 0) / metrics.rows.length,
    contextSwitches: gantt.filter((g, i) => i > 0 && g.pid != null && gantt[i - 1].pid != null).length,
  }
}
