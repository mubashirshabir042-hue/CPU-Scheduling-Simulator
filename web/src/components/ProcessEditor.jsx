import { colorFor } from '../colors.js'

const MAX = 12

export default function ProcessEditor({ processes, setProcesses, showPriority, errors }) {
  const setCount = (n) => {
    n = Math.max(1, Math.min(MAX, n))
    setProcesses((ps) => {
      if (n <= ps.length) return ps.slice(0, n)
      const extra = Array.from({ length: n - ps.length }, (_, i) => ({
        pid: ps.length + i + 1,
        at: '',
        bt: '',
        priority: '',
      }))
      return [...ps, ...extra]
    })
  }

  const update = (idx, field, value) => {
    if (value !== '' && !/^\d{0,3}$/.test(value)) return
    setProcesses((ps) => ps.map((p, i) => (i === idx ? { ...p, [field]: value } : p)))
  }

  const remove = (idx) =>
    setProcesses((ps) =>
      ps.length === 1 ? ps : ps.filter((_, i) => i !== idx).map((p, i) => ({ ...p, pid: i + 1 })),
    )

  const fields = [
    ['at', 'Arrival time', '0'],
    ['bt', 'Burst time', '≥ 1'],
    ...(showPriority ? [['priority', 'Priority', '0 = highest']] : []),
  ]

  return (
    <div className="editor">
      <div className="editor__count">
        <span className="label">How many processes are in the system?</span>
        <div className="stepper">
          <button onClick={() => setCount(processes.length - 1)} aria-label="Remove a process">
            −
          </button>
          <input
            type="number"
            min="1"
            max={MAX}
            value={processes.length}
            onChange={(e) => setCount(parseInt(e.target.value || '1', 10))}
            aria-label="Number of processes"
          />
          <button onClick={() => setCount(processes.length + 1)} aria-label="Add a process">
            +
          </button>
        </div>
      </div>

      <div className="ptable" style={{ '--cols': fields.length }}>
        <div className="ptable__head">
          <span>Process</span>
          {fields.map(([f, label]) => (
            <span key={f}>{label}</span>
          ))}
          <span />
        </div>
        {processes.map((p, i) => (
          <div className="ptable__row" key={p.pid} style={{ animationDelay: `${i * 30}ms` }}>
            <span className="pid-chip" style={{ '--c': colorFor(p.pid) }}>
              P{p.pid}
            </span>
            {fields.map(([f, label, ph]) => (
              <input
                key={f}
                className={`cell ${errors?.[`${i}.${f}`] ? 'has-error' : ''}`}
                inputMode="numeric"
                placeholder={ph}
                value={p[f]}
                aria-label={`${label} for P${p.pid}`}
                onChange={(e) => update(i, f, e.target.value.trim())}
              />
            ))}
            <button className="row-remove" onClick={() => remove(i)} aria-label={`Remove P${p.pid}`}>
              ×
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
