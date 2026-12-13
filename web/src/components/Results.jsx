import { useEffect, useState } from 'react'
import { colorFor } from '../colors.js'

const fmt = (x) => (Number.isInteger(x) ? String(x) : x.toFixed(2))

function useCountUp(value, ms = 900) {
  const [v, setV] = useState(0)
  useEffect(() => {
    let raf
    const t0 = performance.now()
    const tick = (now) => {
      const k = Math.min(1, (now - t0) / ms)
      setV(value * (1 - Math.pow(1 - k, 3)))
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, ms])
  return v
}

function MetricCard({ title, short, formula, field, avg, total, rows, tone }) {
  const shown = useCountUp(avg)
  const max = Math.max(...rows.map((r) => r[field]), 1)
  const hi = rows.reduce((a, b) => (b[field] > a[field] ? b : a))
  const lo = rows.reduce((a, b) => (b[field] < a[field] ? b : a))
  return (
    <div className={`metric metric--${tone}`}>
      <div className="metric__head">
        <div>
          <span className="metric__label">{title}</span>
          <div className="metric__value">
            {shown.toFixed(2)}
            <small>units</small>
          </div>
        </div>
        <span className="metric__badge">{short}</span>
      </div>
      <div className="metric__formula mono">
        <span>{formula}</span>
        <span>
          Avg = Σ{short} / n = {total} / {rows.length} = <b>{avg.toFixed(2)}</b>
        </span>
      </div>
      <div className="metric__bars">
        {rows.map((r) => (
          <div className="mbar" key={r.pid} title={`P${r.pid}: ${short} = ${r[field]}`}>
            <span className="mbar__name mono">P{r.pid}</span>
            <span className="mbar__track">
              <span className="mbar__fill" style={{ width: `${(r[field] / max) * 100}%`, '--c': colorFor(r.pid) }} />
              <span className="mbar__avg" style={{ left: `${(avg / max) * 100}%` }} />
            </span>
            <span className="mbar__val mono">{r[field]}</span>
          </div>
        ))}
      </div>
      <div className="metric__foot">
        <span>Highest: <b>P{hi.pid}</b> ({hi[field]})</span>
        <span>Lowest: <b>P{lo.pid}</b> ({lo[field]})</span>
        <span className="metric__avgkey"><i /> average</span>
      </div>
    </div>
  )
}

export function StatCards({ result }) {
  return (
    <>
      <div className="metrics">
        <MetricCard
          title="Average Waiting Time"
          short="WT"
          formula="WT = TAT − BT  (time spent in the ready queue)"
          field="wt"
          avg={result.avgWt}
          total={result.totalWt}
          rows={result.rows}
          tone="wt"
        />
        <MetricCard
          title="Average Turn Around Time"
          short="TAT"
          formula="TAT = CT − AT  (arrival to completion)"
          field="tat"
          avg={result.avgTat}
          total={result.totalTat}
          rows={result.rows}
          tone="tat"
        />
      </div>
      <div className="stats">
        <div className="stat">
          <span className="stat__label">CPU utilization</span>
          <span className="stat__value sm">{result.utilization.toFixed(1)}%</span>
          <span className="stat__sub">{result.idle} idle unit{result.idle === 1 ? '' : 's'}</span>
        </div>
        <div className="stat">
          <span className="stat__label">Avg response time</span>
          <span className="stat__value sm">{result.avgRt.toFixed(2)}</span>
          <span className="stat__sub">first CPU time − AT</span>
        </div>
        <div className="stat">
          <span className="stat__label">Throughput</span>
          <span className="stat__value sm">{result.throughput.toFixed(3)}</span>
          <span className="stat__sub">processes / unit</span>
        </div>
        <div className="stat">
          <span className="stat__label">Total time</span>
          <span className="stat__value sm">{result.makespan}</span>
          <span className="stat__sub">{result.contextSwitches} context switches</span>
        </div>
      </div>
    </>
  )
}

export function ResultsTable({ result, showPriority }) {
  return (
    <div className="rtable-wrap">
      <table className="rtable">
        <thead>
          <tr>
            <th>Process</th>
            <th title="Arrival Time">AT</th>
            <th title="Burst Time">BT</th>
            {showPriority && <th title="Priority">PR</th>}
            <th title="Completion Time">CT</th>
            <th title="Turn Around Time = CT − AT">TAT</th>
            <th title="Waiting Time = TAT − BT">WT</th>
            <th title="Response Time = first run − AT">RT</th>
          </tr>
        </thead>
        <tbody>
          {result.rows.map((r) => (
            <tr key={r.pid}>
              <td>
                <span className="pid-chip" style={{ '--c': colorFor(r.pid) }}>
                  P{r.pid}
                </span>
              </td>
              <td>{r.at}</td>
              <td>{r.bt}</td>
              {showPriority && <td>{r.priority}</td>}
              <td>{r.ct}</td>
              <td>
                <span className="calc">
                  {r.ct} − {r.at} =
                </span>{' '}
                <b>{r.tat}</b>
              </td>
              <td>
                <span className="calc">
                  {r.tat} − {r.bt} =
                </span>{' '}
                <b>{r.wt}</b>
              </td>
              <td>{r.rt}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={showPriority ? 5 : 4}>Average</td>
            <td>
              <b>{fmt(result.avgTat)}</b>
            </td>
            <td>
              <b>{fmt(result.avgWt)}</b>
            </td>
            <td>{fmt(result.rows.reduce((s, r) => s + r.rt, 0) / result.rows.length)}</td>
          </tr>
        </tfoot>
      </table>
      <p className="legend mono">
        CT = Completion Time · TAT = CT − AT · WT = TAT − BT · RT = first CPU time − AT
      </p>
    </div>
  )
}

export function Compare({ all, current }) {
  const max = Math.max(...all.flatMap((a) => [a.result.avgWt, a.result.avgTat]), 1)
  const bestWt = Math.min(...all.map((a) => a.result.avgWt))
  return (
    <div className="compare">
      {all.map(({ algo, result }) => (
        <div key={algo.id} className={`cmp-row ${algo.id === current ? 'is-current' : ''}`}>
          <div className="cmp-name">
            {algo.short}
            {result.avgWt === bestWt && <span className="badge">Lowest WT</span>}
          </div>
          <div className="cmp-bars">
            <div className="cmp-bar">
              <div className="cmp-bar__fill wt" style={{ width: `${(result.avgWt / max) * 100}%` }} />
              <span>{result.avgWt.toFixed(2)}</span>
            </div>
            <div className="cmp-bar">
              <div className="cmp-bar__fill tat" style={{ width: `${(result.avgTat / max) * 100}%` }} />
              <span>{result.avgTat.toFixed(2)}</span>
            </div>
          </div>
        </div>
      ))}
      <div className="cmp-key">
        <span><i className="dot wt" /> Avg waiting time</span>
        <span><i className="dot tat" /> Avg turn around time</span>
      </div>
    </div>
  )
}
