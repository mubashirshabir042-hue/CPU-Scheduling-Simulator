// Round Robin with time quantum (mirrors python/round_robin.py)
// FIFO ready queue; processes arriving during a slice join the queue
// BEFORE the preempted process goes back to the tail.
import { addSegment } from './common.js'

export function roundRobin(processes, quantum) {
  const order = [...processes].sort((a, b) => a.at - b.at || a.pid - b.pid)
  const remaining = Object.fromEntries(processes.map((p) => [p.pid, p.bt]))
  const gantt = []
  const completion = {}
  const queue = []
  const dispatches = [] // ready-queue snapshot at every dispatch (for the explanation)
  let time = 0
  let idx = 0
  let done = 0

  const admit = () => {
    while (idx < order.length && order[idx].at <= time) queue.push(order[idx++])
  }

  admit()
  while (done < order.length) {
    if (queue.length === 0) {
      addSegment(gantt, null, time, order[idx].at)
      time = order[idx].at
      admit()
      continue
    }
    dispatches.push({ time, queue: queue.map((x) => x.pid) })
    const p = queue.shift()
    const run = Math.min(quantum, remaining[p.pid])
    addSegment(gantt, p.pid, time, time + run)
    time += run
    remaining[p.pid] -= run
    admit()
    if (remaining[p.pid] > 0) queue.push(p)
    else {
      completion[p.pid] = time
      done += 1
    }
  }
  return { gantt, completion, dispatches }
}
