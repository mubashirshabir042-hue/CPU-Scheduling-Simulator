// Reads cases JSON from argv[3], runs the web app's JS algorithms, prints results JSON.
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { join } from 'node:path'

const webSrc = process.argv[2]
const imp = (f) => import(pathToFileURL(join(webSrc, 'algorithms', f)).href)
const { simulate } = await imp('index.js')
const { buildEvents } = await imp('explain.js')
const { buildComments, compareTwo, recommend } = await imp('analysis.js')
const { ALGORITHMS } = await imp('index.js')

const cases = JSON.parse(readFileSync(process.argv[3], 'utf8'))
const out = cases.map((c) => {
  const res = {}
  for (const id of ['fcfs', 'sjf', 'priority', 'rr']) {
    const r = simulate(id, c.procs, c.q)
    buildEvents(id, r, c.q) // must not throw
    res[id] = {
      gantt: r.gantt.map((g) => [g.label, g.start, g.end]),
      ct: Object.fromEntries(r.rows.map((x) => [x.pid, x.ct])),
      avgWt: r.avgWt,
      avgTat: r.avgTat,
    }
  }
  // analysis: comments for every algorithm, compare for every pair
  const all = ALGORITHMS.map((a) => ({ algo: a, result: simulate(a.id, c.procs, c.q) }))
  const noPri = all.filter((x) => x.algo.id !== 'priority')
  const analysis = {}
  for (const set of [['all', all], ['noPri', noPri]]) {
    const [tag, list] = set
    analysis[tag] = {
      rec: recommend(list).ids,
      comments: Object.fromEntries(list.map((x) => {
        const a = buildComments(x.algo.id, list, c.q)
        return [x.algo.id, {
          rank: a.rank.rank, of: a.rank.of, verdict: a.verdict.label,
          text: [...a.comments.map((k) => k.title + ': ' + k.text), a.recommendation, a.verdict.text].join(' | '),
        }]
      })),
      pairs: list.flatMap((x) => list.filter((y) => y !== x).map((y) => {
        const r = compareTwo(x, y)
        return { a: x.algo.id, b: y.algo.id, overall: r.overall, summary: r.summary,
          metrics: r.metrics.map((m) => [m.key, m.va, m.vb, m.winner]),
          per: r.perProcess.map((p) => [p.pid, p.tatA, p.tatB, p.winner]) }
      })),
    }
  }
  res.analysis = analysis
  return res
})
process.stdout.write(JSON.stringify(out))
