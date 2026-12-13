// Analysis built on top of the verified simulations:
//   * buildComments  - input-aware remarks + verdict after a run
//   * compareTwo     - head-to-head comparison of two algorithms
// Everything here is computed from real simulation results; no fixed text
// claims a number or a ranking that was not measured on the current input.
//
// Note: TAT = WT + BT and the bursts are the same for every algorithm, so
// ranking by average TAT and by average WT always gives the same order.

import { ALGORITHMS } from './index.js'

const EPS = 1e-9
const f2 = (x) => x.toFixed(2)
const P = (pid) => `P${pid}`
const nameOf = (id) => ALGORITHMS.find((a) => a.id === id).short
const listNames = (ids) => ids.map(nameOf).join(' and ')
const sameGantt = (a, b) => JSON.stringify(a.gantt) === JSON.stringify(b.gantt)
const maxWtRow = (r) => r.rows.reduce((a, b) => (b.wt > a.wt ? b : a))

/** 1-based rank (lower value = better) with ties sharing a rank. */
export function rankBy(all, id, key) {
  const me = all.find((x) => x.algo.id === id).result[key]
  const better = all.filter((x) => x.result[key] < me - EPS).length
  const tied = all.filter((x) => x.algo.id !== id && Math.abs(x.result[key] - me) <= EPS).map((x) => x.algo.id)
  return { rank: better + 1, of: all.length, tied }
}

/** Best algorithm(s) for this input: lowest avg TAT, then lowest avg response time. */
export function recommend(all) {
  const bestTat = Math.min(...all.map((x) => x.result.avgTat))
  let best = all.filter((x) => x.result.avgTat - bestTat <= EPS)
  const bestRt = Math.min(...best.map((x) => x.result.avgRt))
  const byRt = best.filter((x) => x.result.avgRt - bestRt <= EPS)
  return { ids: byRt.map((x) => x.algo.id), tiedOnTat: best.map((x) => x.algo.id), bestTat }
}

export function verdictFor(all, id) {
  const me = all.find((x) => x.algo.id === id).result
  const bestTat = Math.min(...all.map((x) => x.result.avgTat))
  const gap = (me.avgTat - bestTat) / bestTat
  if (gap <= EPS) return { label: 'Recommended', tone: 'good', gap }
  if (gap <= 0.1) return { label: 'Suitable', tone: 'ok', gap }
  return { label: 'Not recommended', tone: 'bad', gap }
}

export function buildComments(algoId, all, quantum) {
  const entry = all.find((x) => x.algo.id === algoId)
  const r = entry.result
  const name = entry.algo.short
  const n = r.rows.length
  const get = (id) => all.find((x) => x.algo.id === id)?.result
  const comments = []

  // 1. summary
  comments.push({
    tone: 'info',
    title: 'Result',
    text: `${name} finished all ${n} process${n > 1 ? 'es' : ''} by t = ${r.makespan}. Average turnaround time is ${f2(r.avgTat)} and average waiting time is ${f2(r.avgWt)} units.`,
  })

  // 2. speed ranking
  const rk = rankBy(all, algoId, 'avgTat')
  const rec = recommend(all)
  const bestTat = rec.bestTat
  let speed
  if (rk.rank === 1) {
    speed = rk.tied.length
      ? `Fastest on this input, tied with ${listNames(rk.tied)} (avg TAT ${f2(r.avgTat)}).`
      : `Fastest of the ${rk.of} algorithms on this input: lowest avg TAT (${f2(r.avgTat)}).`
  } else {
    const bestNames = listNames(rec.tiedOnTat)
    const diff = r.avgTat - bestTat
    speed = `Ranks #${rk.rank} of ${rk.of} by avg TAT. It is ${f2(diff)} units (${((diff / bestTat) * 100).toFixed(1)}%) slower than ${bestNames} (${f2(bestTat)}).`
  }
  comments.push({ tone: rk.rank === 1 ? 'good' : rk.rank === rk.of ? 'bad' : 'warn', title: 'Speed', text: speed })

  // 3. algorithm-specific observations
  const sjf = get('sjf')
  const fcfs = get('fcfs')
  if (algoId === 'fcfs') {
    const convoy = findConvoy(r)
    if (convoy) {
      comments.push({
        tone: 'warn',
        title: 'Convoy effect',
        text: `${P(convoy.long.pid)} (burst ${convoy.long.bt}) held the CPU while shorter job${convoy.short.length > 1 ? 's' : ''} ${convoy.short.map((s) => `${P(s.pid)} (burst ${s.bt})`).join(', ')} waited behind it. That is why FCFS waits longer than SJF here.`,
      })
    } else if (sjf && sameGantt(r, sjf)) {
      comments.push({ tone: 'good', title: 'Arrival order', text: 'Arrival order already puts short jobs first, so FCFS gives exactly the same schedule as SJF on this input.' })
    }
  }
  if (algoId === 'sjf') {
    const pre = countPreemptions(r)
    comments.push({
      tone: 'good',
      title: 'Optimal waiting time',
      text: `Preemptive SJF (SRTF) always gives the minimum possible average waiting time, so no algorithm can beat ${f2(r.avgWt)} on this input.${pre ? ` It preempted ${pre} time${pre > 1 ? 's' : ''} to keep the shortest job running.` : ''}`,
    })
  }
  if (algoId === 'priority') {
    if (sjf && sameGantt(r, sjf)) {
      comments.push({ tone: 'good', title: 'Priorities', text: 'The priorities happen to favour the shorter jobs, so Priority produced exactly the same schedule as SJF.' })
    } else if (sjf) {
      comments.push({
        tone: 'warn',
        title: 'Priorities vs burst',
        text: `Priority ignores burst length, so its avg waiting time is ${f2(r.avgWt - sjf.avgWt)} units higher than SJF's ${f2(sjf.avgWt)}.`,
      })
    }
    const low = r.rows.reduce((a, b) => (b.priority > a.priority || (b.priority === a.priority && b.wt > a.wt) ? b : a))
    if (low.wt > r.avgWt + EPS && low.wt >= 2 * r.avgWt) {
      comments.push({ tone: 'bad', title: 'Starvation risk', text: `Lowest-priority ${P(low.pid)} (priority ${low.priority}) waited ${low.wt} units, ${(low.wt / r.avgWt).toFixed(1)}× the average. Aging would prevent this.` })
    }
  }
  if (algoId === 'rr') {
    const maxBt = Math.max(...r.rows.map((x) => x.bt))
    if (fcfs && sameGantt(r, fcfs)) {
      comments.push({
        tone: 'warn',
        title: 'Quantum size',
        text: quantum >= maxBt
          ? `q = ${quantum} is at least the longest burst (${maxBt}), so every process finishes in one slice. RR behaves exactly like FCFS here.`
          : `With q = ${quantum}, the schedule came out exactly the same as FCFS on this input.`,
      })
    } else if (r.contextSwitches > 2 * n) {
      comments.push({ tone: 'warn', title: 'Quantum size', text: `q = ${quantum} is small for these bursts, so there were ${r.contextSwitches} context switches. In a real OS each switch costs time.` })
    }
    const rtRank = rankBy(all, 'rr', 'avgRt')
    comments.push({
      tone: rtRank.rank === 1 ? 'good' : 'info',
      title: 'Responsiveness',
      text: `Average response time is ${f2(r.avgRt)}, rank #${rtRank.rank} of ${rtRank.of}${rtRank.rank === 1 ? ': processes start quickly, which is why RR suits interactive systems' : ''}.`,
    })
  }

  // 4. fairness
  const worst = maxWtRow(r)
  if (worst.wt > 0) {
    comments.push({ tone: 'info', title: 'Longest wait', text: `${P(worst.pid)} waited the longest: ${worst.wt} units (TAT ${worst.tat}). Average waiting time is ${f2(r.avgWt)}.` })
  } else {
    comments.push({ tone: 'good', title: 'No waiting', text: 'No process had to wait at all: every one started as soon as it arrived.' })
  }

  // 5. idle CPU
  if (r.idle > 0) {
    const gaps = r.gantt.filter((g) => g.pid == null).map((g) => `${g.start}–${g.end}`).join(', ')
    comments.push({ tone: 'info', title: 'CPU idle', text: `The CPU was idle for ${r.idle} unit${r.idle > 1 ? 's' : ''} (t = ${gaps}) because no process had arrived. Idle time does not count as waiting.` })
  }

  // 6. recommendation
  const v = verdictFor(all, algoId)
  const recIds = rec.ids
  let recText
  if (recIds.includes(algoId) && v.label === 'Recommended') {
    recText = `${name} is the best choice for this input.`
  } else {
    recText = `For this input, ${listNames(recIds)} ${recIds.length > 1 ? 'are' : 'is'} recommended (avg TAT ${f2(bestTat)}).`
  }
  if (recIds.includes('sjf')) recText += ' Note: SJF needs burst times known in advance, which a real OS can only estimate.'
  const vText = v.label === 'Recommended'
    ? 'It has the lowest average turnaround time.'
    : v.label === 'Suitable'
      ? `Its avg TAT is within 10% of the best (${(v.gap * 100).toFixed(1)}% higher).`
      : `Its avg TAT is ${(v.gap * 100).toFixed(1)}% higher than the best.`

  return { comments, verdict: { ...v, text: vText }, recommendation: recText, rank: rk }
}

// a long job that ran while at least one much shorter job (≤ half its burst) was waiting
function findConvoy(r) {
  for (const g of r.gantt) {
    if (g.pid == null) continue
    const long = r.rows.find((x) => x.pid === g.pid)
    const short = r.rows.filter((s) => s.pid !== long.pid && s.at < g.end && s.ct > g.end && s.bt * 2 <= long.bt)
    if (short.length) return { long, short }
  }
  return null
}

function countPreemptions(r) {
  let c = 0
  r.gantt.forEach((g, i) => {
    const next = r.gantt[i + 1]
    if (g.pid != null && next && next.start === g.end && r.rows.find((x) => x.pid === g.pid).ct !== g.end) c++
  })
  return c
}

// ---------------------------------------------------------------- compare
export const COMPARE_METRICS = [
  { key: 'avgTat', label: 'Avg turnaround time', better: 'lower', fmt: f2 },
  { key: 'avgWt', label: 'Avg waiting time', better: 'lower', fmt: f2 },
  { key: 'avgRt', label: 'Avg response time', better: 'lower', fmt: f2 },
  { key: 'maxWt', label: 'Longest single wait', better: 'lower', fmt: String },
  { key: 'makespan', label: 'All done at (t)', better: 'lower', fmt: String },
  { key: 'contextSwitches', label: 'Context switches', better: 'lower', fmt: String },
  { key: 'utilization', label: 'CPU utilization', better: 'higher', fmt: (x) => `${x.toFixed(1)}%` },
]

export function compareTwo(a, b) {
  const val = (res, key) => (key === 'maxWt' ? maxWtRow(res).wt : res[key])
  const metrics = COMPARE_METRICS.map((m) => {
    const va = val(a.result, m.key)
    const vb = val(b.result, m.key)
    let winner = 'tie'
    if (Math.abs(va - vb) > EPS) winner = (m.better === 'lower' ? va < vb : va > vb) ? 'a' : 'b'
    return { ...m, va, vb, winner, diff: Math.abs(va - vb) }
  })
  const perProcess = a.result.rows.map((ra) => {
    const rb = b.result.rows.find((x) => x.pid === ra.pid)
    return {
      pid: ra.pid,
      tatA: ra.tat, tatB: rb.tat,
      wtA: ra.wt, wtB: rb.wt,
      winner: ra.tat < rb.tat ? 'a' : rb.tat < ra.tat ? 'b' : 'tie',
    }
  })
  const wins = { a: metrics.filter((m) => m.winner === 'a').length, b: metrics.filter((m) => m.winner === 'b').length }
  const tat = metrics[0]
  const rt = metrics[2]
  let overall = tat.winner
  let basis = 'avgTat'
  if (overall === 'tie') { overall = rt.winner; basis = 'avgRt' }
  const nameA = a.algo.short
  const nameB = b.algo.short
  let summary
  if (overall === 'tie') {
    summary = `${nameA} and ${nameB} perform equally on this input: same avg TAT (${f2(tat.va)}) and same avg response time.`
  } else {
    const W = overall === 'a' ? nameA : nameB
    const L = overall === 'a' ? nameB : nameA
    const m = basis === 'avgTat' ? tat : rt
    const wv = overall === 'a' ? m.va : m.vb
    const lv = overall === 'a' ? m.vb : m.va
    summary = basis === 'avgTat'
      ? `${W} is better on this input: avg TAT ${f2(wv)} vs ${f2(lv)} for ${L} (${f2(lv - wv)} units lower, so ${L} is ${(((lv - wv) / wv) * 100).toFixed(1)}% slower). Avg WT is lower by the same amount.`
      : `Both have the same avg TAT (${f2(tat.va)}), but ${W} responds faster: avg response time ${f2(wv)} vs ${f2(lv)}.`
  }
  return { metrics, perProcess, wins, overall, summary }
}
