import { useEffect, useMemo, useRef } from 'react'
import { buildEvents } from '../algorithms/explain.js'
import { colorFor } from '../colors.js'

const KIND = {
  arrive: { icon: '↓', label: 'Arrival' },
  run: { icon: '▶', label: 'Dispatch' },
  keep: { icon: '→', label: 'Continues' },
  preempt: { icon: '⇄', label: 'Preempted' },
  done: { icon: '✓', label: 'Completed' },
  idle: { icon: '○', label: 'Idle' },
}

export default function AlgorithmInsight({ algo, result, quantum, pb }) {
  const events = useMemo(() => buildEvents(algo.id, result, quantum), [algo.id, result, quantum])
  const { t, seek } = pb
  const logRef = useRef(null)

  // the latest event at or before the playhead is the "current" one
  let current = -1
  events.forEach((e, i) => { if (e.time <= t + 1e-9) current = i })

  useEffect(() => {
    const box = logRef.current
    const el = box?.querySelector('.ev.is-current')
    if (!box || !el) return
    const top = el.offsetTop - box.clientHeight / 2 + el.clientHeight / 2
    box.scrollTo({ top, behavior: 'smooth' })
  }, [current])

  const preemptions = events.reduce((s, e) => s + e.items.filter((i) => i.kind === 'preempt').length, 0)
  const procSegs = result.gantt.filter((g) => g.pid != null)

  return (
    <div className="insight">
      <div className="insight__about">
        <div className="insight__title">
          <h3>How {algo.short} works</h3>
          <span className={`pill ${algo.preemptive ? 'pill--on' : ''}`}>
            {algo.preemptive ? 'Preemptive' : 'Non-preemptive by nature'}
          </span>
          {algo.needsQuantum && <span className="pill">q = {quantum}</span>}
        </div>
        <ol className="how">
          {algo.how.map((h, i) => (
            <li key={i}>
              <span className="how__n">{i + 1}</span>
              {h}
            </li>
          ))}
        </ol>
        <div className="proscons">
          <div><span className="pc pc--pro">Strength</span>{algo.pros}</div>
          <div><span className="pc pc--con">Weakness</span>{algo.cons}</div>
        </div>

        <div className="seq">
          <div className="seq__head">
            <h4>Execution sequence</h4>
            <span className="muted small-inline">
              {procSegs.length} CPU bursts · {preemptions} preemption{preemptions === 1 ? '' : 's'}
            </span>
          </div>
          <div className="seq__flow">
            {result.gantt.map((g, i) => (
              <span key={i} className="seq__step">
                {i > 0 && <span className="seq__arrow">→</span>}
                <button
                  className={`seq__chip ${g.pid == null ? 'is-idle' : ''} ${g.start <= t && t < g.end ? 'is-now' : ''}`}
                  style={{ '--c': colorFor(g.pid) || '#8a90a6' }}
                  onClick={() => seek(g.start)}
                >
                  {g.label}
                  <small>{g.start}–{g.end}</small>
                </button>
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="insight__log">
        <div className="seq__head">
          <h4>Step-by-step execution</h4>
          <span className="muted small-inline">Follows the playhead · click a step to jump</span>
        </div>
        <div className="log" ref={logRef}>
          {events.map((e, i) => (
            <button
              key={e.time}
              className={`ev ${i === current ? 'is-current' : ''} ${i > current ? 'is-future' : ''}`}
              onClick={() => seek(e.time)}
            >
              <span className="ev__time mono">t={e.time}</span>
              <span className="ev__items">
                {e.items.map((it, j) => (
                  <span key={j} className={`ev__item k-${it.kind}`} style={{ '--c': colorFor(it.pid) || '#8a90a6' }}>
                    <span className="ev__icon" title={KIND[it.kind].label}>{KIND[it.kind].icon}</span>
                    <span>{it.text}</span>
                  </span>
                ))}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
