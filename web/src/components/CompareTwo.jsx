import { useMemo, useState } from 'react'
import { ALGORITHMS } from '../algorithms/index.js'
import { compareTwo, recommend } from '../algorithms/analysis.js'
import { colorFor } from '../colors.js'

// Optional feature (not part of the assignment): pick any two algorithms
// and compare them head to head on the same input.
export default function CompareTwo({ all, currentId, quantum, hasPriority }) {
  const [open, setOpen] = useState(false)
  const available = all.map((x) => x.algo.id)
  const defaultB = () => {
    const rec = recommend(all).ids.find((id) => id !== currentId)
    return rec || available.find((id) => id !== currentId)
  }
  const [aId, setA] = useState(currentId)
  const [bId, setB] = useState(defaultB)

  const A = all.find((x) => x.algo.id === aId)
  const B = all.find((x) => x.algo.id === bId)
  const cmp = useMemo(() => (A && B && aId !== bId ? compareTwo(A, B) : null), [A, B, aId, bId])
  const scale = A && B ? Math.max(A.result.makespan, B.result.makespan) : 1

  const pick = (slot, id) => {
    if (slot === 'a') { if (id === bId) setB(aId); setA(id) }
    else { if (id === aId) setA(bId); setB(id) }
  }

  return (
    <div className={`panel cmp2 ${open ? 'is-open' : ''}`}>
      <div className="panel__head">
        <span className="panel__num opt">+</span>
        <div>
          <h2>
            Compare two algorithms <span className="tag tag--opt">Optional · extra feature</span>
          </h2>
          <p className="muted">Pick any two algorithms and see which one is better on this exact input.</p>
        </div>
        <div className="panel__actions">
          <button className={`switch ${open ? 'is-on' : ''}`} onClick={() => setOpen((o) => !o)} aria-pressed={open}>
            <span className="switch__knob" />
            <span>{open ? 'On' : 'Off'}</span>
          </button>
        </div>
      </div>

      {open && (
        <div className="cmp2__body">
          <div className="cmp2__pickers">
            <Picker label="Algorithm A" value={aId} other={bId} onPick={(id) => pick('a', id)} available={available} />
            <span className="cmp2__vs">VS</span>
            <Picker label="Algorithm B" value={bId} other={aId} onPick={(id) => pick('b', id)} available={available} />
          </div>
          {!hasPriority && <p className="muted small">Priority is unavailable because the input has no priorities.</p>}

          {cmp && (
            <>
              <div className={`cmp2__verdict ${cmp.overall === 'tie' ? 'is-tie' : ''}`}>
                <span className="cmp2__trophy">{cmp.overall === 'tie' ? '=' : '🏆'}</span>
                <div>
                  <b>{cmp.overall === 'tie' ? 'It’s a tie' : `${(cmp.overall === 'a' ? A : B).algo.name} wins`}</b>
                  <p>{cmp.summary}</p>
                  <span className="muted small-inline">
                    Metric wins: {A.algo.short} {cmp.wins.a} · {B.algo.short} {cmp.wins.b}
                    {A.algo.needsQuantum || B.algo.needsQuantum ? ` · Round Robin uses q = ${quantum}` : ''}
                  </span>
                </div>
              </div>

              <div className="cmp2__gantts">
                {[A, B].map((x, i) => (
                  <div key={x.algo.id} className="mini">
                    <span className="mini__name">
                      <span className="mini__slot">{i ? 'B' : 'A'}</span>
                      {x.algo.short}
                    </span>
                    <div className="mini__track">
                      {x.result.gantt.map((g, j) => (
                        <span
                          key={j}
                          className={`mini__blk ${g.pid == null ? 'is-idle' : ''}`}
                          style={{ left: `${(g.start / scale) * 100}%`, width: `${((g.end - g.start) / scale) * 100}%`, '--c': colorFor(g.pid) }}
                          title={`${g.label}: ${g.start} → ${g.end}`}
                        >
                          {(g.end - g.start) / scale > 0.045 ? g.label : ''}
                        </span>
                      ))}
                    </div>
                    <span className="mini__end mono">{x.result.makespan}</span>
                  </div>
                ))}
                <p className="muted small">Both charts use the same time scale (0 – {scale}).</p>
              </div>

              <div className="cmp2__grid">
                <table className="rtable cmp2__table">
                  <thead>
                    <tr>
                      <th>Metric</th>
                      <th>{A.algo.short}</th>
                      <th>{B.algo.short}</th>
                      <th>Better</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cmp.metrics.map((m) => (
                      <tr key={m.key}>
                        <td className="cmp2__metric">
                          {m.label}
                          <small>{m.better} is better</small>
                        </td>
                        <td className={m.winner === 'a' ? 'win' : ''}>{m.fmt(m.va)}</td>
                        <td className={m.winner === 'b' ? 'win' : ''}>{m.fmt(m.vb)}</td>
                        <td>
                          {m.winner === 'tie' ? (
                            <span className="muted">Equal</span>
                          ) : (
                            <span className="better">
                              {(m.winner === 'a' ? A : B).algo.short}
                              <small> by {m.key === 'utilization' ? `${m.diff.toFixed(1)}%` : Number.isInteger(m.diff) ? m.diff : m.diff.toFixed(2)}</small>
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <table className="rtable cmp2__table">
                  <thead>
                    <tr>
                      <th>Process</th>
                      <th>TAT · {A.algo.short}</th>
                      <th>TAT · {B.algo.short}</th>
                      <th>Finishes sooner</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cmp.perProcess.map((p) => (
                      <tr key={p.pid}>
                        <td>
                          <span className="pid-chip" style={{ '--c': colorFor(p.pid) }}>P{p.pid}</span>
                        </td>
                        <td className={p.winner === 'a' ? 'win' : ''}>{p.tatA}</td>
                        <td className={p.winner === 'b' ? 'win' : ''}>{p.tatB}</td>
                        <td>
                          {p.winner === 'tie' ? <span className="muted">Same</span> : <span className="better">{(p.winner === 'a' ? A : B).algo.short}<small> by {Math.abs(p.tatA - p.tatB)}</small></span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}

function Picker({ label, value, other, onPick, available }) {
  return (
    <div className="picker">
      <span className="live__label">{label}</span>
      <div className="seg seg--wide" role="radiogroup" aria-label={label}>
        {ALGORITHMS.map((a) => (
          <button
            key={a.id}
            role="radio"
            aria-checked={value === a.id}
            className={value === a.id ? 'is-on' : other === a.id ? 'is-other' : ''}
            disabled={!available.includes(a.id)}
            onClick={() => onPick(a.id)}
            title={!available.includes(a.id) ? 'Needs priorities in the input' : a.name}
          >
            {a.short}
          </button>
        ))}
      </div>
    </div>
  )
}
