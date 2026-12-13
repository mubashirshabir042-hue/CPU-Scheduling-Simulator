// Turns a finished simulation into a readable, time-ordered event log:
// arrivals, dispatches (with the reason this process was chosen),
// preemptions, idle gaps and completions.

const P = (pid) => `P${pid}`

export function buildEvents(algoId, result, quantum) {
  const { gantt, rows, dispatches = [] } = result
  const byPid = Object.fromEntries(rows.map((r) => [r.pid, r]))

  const ranBefore = (pid, t) =>
    gantt.reduce((s, g) => (g.pid === pid ? s + Math.max(0, Math.min(g.end, t) - g.start) : s), 0)
  const rem = (pid, t) => byPid[pid].bt - ranBefore(pid, t)
  const readyAt = (t) => rows.filter((r) => r.at <= t && r.ct > t)

  const times = new Set()
  gantt.forEach((g) => times.add(g.start))
  rows.forEach((r) => { times.add(r.at); times.add(r.ct) })
  dispatches.forEach((d) => times.add(d.time))

  const events = []
  for (const t of [...times].sort((a, b) => a - b)) {
    const items = []
    const seg = gantt.find((g) => g.start === t)
    const prev = gantt.find((g) => g.end === t)
    const continuing = gantt.find((g) => g.start < t && t < g.end && g.pid != null)

    // 1. completions
    for (const r of rows.filter((r) => r.ct === t)) {
      items.push({
        kind: 'done',
        pid: r.pid,
        text: `${P(r.pid)} completes. TAT = ${r.ct} − ${r.at} = ${r.tat}, WT = ${r.tat} − ${r.bt} = ${r.wt}`,
      })
    }

    // 2. arrivals
    for (const r of rows.filter((r) => r.at === t)) {
      const extra = algoId === 'priority' ? `, priority ${r.priority}` : ''
      items.push({ kind: 'arrive', pid: r.pid, text: `${P(r.pid)} arrives (burst ${r.bt}${extra}) and enters the ready queue` })
    }

    // 3. preemption of the previous process
    if (prev && prev.pid != null && seg && seg.pid !== prev.pid && rem(prev.pid, t) > 0) {
      const a = prev.pid
      const b = seg.pid
      let text = `${P(a)} is preempted with ${rem(a, t)} unit(s) left`
      if (algoId === 'sjf') text += `: ${P(b)} has a shorter remaining time (${rem(b, t)} < ${rem(a, t)})`
      if (algoId === 'priority') text += `: ${P(b)} has a higher priority (${byPid[b].priority} < ${byPid[a].priority})`
      if (algoId === 'rr') text = `${P(a)} used its full quantum (q = ${quantum}) and goes to the back of the queue with ${rem(a, t)} unit(s) left`
      items.push({ kind: 'preempt', pid: a, text })
    }

    // 4. dispatch: why this process got the CPU
    if (seg) {
      if (seg.pid == null) {
        items.push({ kind: 'idle', pid: null, text: `Ready queue is empty, so the CPU stays idle until t = ${seg.end}` })
      } else {
        items.push({ kind: 'run', pid: seg.pid, text: dispatchReason(algoId, seg.pid, t, readyAt(t), rem, byPid, dispatches, quantum) })
      }
    } else if (continuing && algoId === 'rr' && dispatches.some((d) => d.time === t)) {
      items.push({
        kind: 'run',
        pid: continuing.pid,
        text: `${P(continuing.pid)}'s quantum ended, but the ready queue is empty, so ${P(continuing.pid)} runs again`,
      })
    } else if (continuing && rows.some((r) => r.at === t)) {
      const c = continuing.pid
      const others = rows.filter((r) => r.at === t)
      let text = `${P(c)} keeps the CPU`
      if (algoId === 'fcfs') text += ': FCFS never interrupts a running process'
      if (algoId === 'sjf') text += `: its remaining time ${rem(c, t)} ≤ ${others.map((o) => `${P(o.pid)}'s ${o.bt}`).join(', ')}`
      if (algoId === 'priority') text += `: its priority ${byPid[c].priority} ≤ ${others.map((o) => `${P(o.pid)}'s ${o.priority}`).join(', ')}`
      if (algoId === 'rr') text += ` until its quantum ends; ${others.map((o) => P(o.pid)).join(', ')} ${others.length > 1 ? 'wait' : 'waits'} in the queue`
      items.push({ kind: 'keep', pid: c, text })
    }

    if (items.length) events.push({ time: t, items })
  }
  return events
}

function dispatchReason(algoId, pid, t, ready, rem, byPid, dispatches, quantum) {
  const others = ready.filter((r) => r.pid !== pid)
  if (algoId === 'rr') {
    const d = dispatches.find((x) => x.time === t)
    const q = d ? `[${d.queue.map(P).join(', ')}]` : ''
    const slice = Math.min(quantum, rem(pid, t))
    return `${P(pid)} is at the front of the ready queue ${q} and runs for ${slice} unit(s) (min of q = ${quantum} and ${rem(pid, t)} left)`
  }
  if (others.length === 0) return `${P(pid)} gets the CPU: it is the only process ready`

  if (algoId === 'fcfs') {
    return `${P(pid)} gets the CPU: earliest arrival among waiting processes (${ready.map((r) => `${P(r.pid)}@${r.at}`).join(', ')})`
  }
  if (algoId === 'sjf') {
    const list = ready.map((r) => `${P(r.pid)}=${rem(r.pid, t)}`).join(', ')
    const tie = others.some((o) => rem(o.pid, t) === rem(pid, t)) ? ', tie broken by earlier arrival' : ''
    return `${P(pid)} gets the CPU: shortest remaining time (${list})${tie}`
  }
  const list = ready.map((r) => `${P(r.pid)}=${r.priority}`).join(', ')
  const tie = others.some((o) => o.priority === byPid[pid].priority) ? ', tie broken by earlier arrival' : ''
  return `${P(pid)} gets the CPU: highest priority, lowest number (${list})${tie}`
}
