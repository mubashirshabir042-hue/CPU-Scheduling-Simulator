// FCFS - First Come First Serve (mirrors python/fcfs.py)
// Earliest arrival runs first, to completion. Tie: lower process number.
import { addSegment } from './common.js'

export function fcfs(processes) {
  const gantt = []
  const completion = {}
  let time = 0
  const order = [...processes].sort((a, b) => a.at - b.at || a.pid - b.pid)
  for (const p of order) {
    if (time < p.at) {
      addSegment(gantt, null, time, p.at) // CPU idle
      time = p.at
    }
    addSegment(gantt, p.pid, time, time + p.bt)
    time += p.bt
    completion[p.pid] = time
  }
  return { gantt, completion }
}
