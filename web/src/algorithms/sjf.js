// SJF Preemptive / SRTF (mirrors python/sjf.py)
// Every time unit: run the arrived process with the shortest REMAINING time.
// Tie: earlier arrival, then lower process number.
import { addSegment } from './common.js'

export function sjf(processes) {
  const remaining = Object.fromEntries(processes.map((p) => [p.pid, p.bt]))
  const gantt = []
  const completion = {}
  let time = 0
  let done = 0

  while (done < processes.length) {
    const ready = processes.filter((p) => p.at <= time && remaining[p.pid] > 0)
    if (ready.length === 0) {
      const next = Math.min(...processes.filter((p) => remaining[p.pid] > 0).map((p) => p.at))
      addSegment(gantt, null, time, next)
      time = next
      continue
    }
    ready.sort((a, b) => remaining[a.pid] - remaining[b.pid] || a.at - b.at || a.pid - b.pid)
    const cur = ready[0]
    addSegment(gantt, cur.pid, time, time + 1)
    remaining[cur.pid] -= 1
    time += 1
    if (remaining[cur.pid] === 0) {
      completion[cur.pid] = time
      done += 1
    }
  }
  return { gantt, completion }
}
