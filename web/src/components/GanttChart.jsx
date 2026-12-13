import { useMemo, useState } from 'react'
import { colorFor } from '../colors.js'

const SPEEDS = [0.5, 1, 2, 4]

export default function GanttChart({ result, pb }) {
  const { gantt, makespan, rows } = result
  const { t, playing, speed, setSpeed, toggle, seek } = pb
  const [view, setView] = useState('timeline')

  // every time something happens: used by the step buttons
  const marks = useMemo(() => {
    const s = new Set([0, makespan])
    gantt.forEach((g) => { s.add(g.start); s.add(g.end) })
    rows.forEach((r) => s.add(r.at))
    return [...s].sort((a, b) => a - b)
  }, [gantt, rows, makespan])

  // slice numbers + remaining time after each block (for tooltips)
  const slices = useMemo(() => {
    const count = {}
    const ran = {}
    const total = {}
    gantt.forEach((g) => { if (g.pid != null) total[g.pid] = (total[g.pid] || 0) + 1 })
    return gantt.map((g) => {
      if (g.pid == null) return null
      count[g.pid] = (count[g.pid] || 0) + 1
      ran[g.pid] = (ran[g.pid] || 0) + (g.end - g.start)
      const bt = rows.find((r) => r.pid === g.pid).bt
      return { n: count[g.pid], of: total[g.pid], left: bt - ran[g.pid] }
    })
  }, [gantt, rows])

  const running = gantt.find((g) => g.start <= t && t < g.end)
  const done = rows.filter((r) => r.ct <= t)
  const waiting = rows.filter((r) => r.at <= t && r.ct > t && r.pid !== running?.pid)
  const notArrived = rows.filter((r) => r.at > t)
  const idleTotal = result.idle

  const prev = () => seek([...marks].reverse().find((m) => m < t - 0.001) ?? 0)
  const next = () => seek(marks.find((m) => m > t + 0.001) ?? makespan)

  return (
    <div className="gantt">
      <div className="gantt__controls">
        <div className="transport">
          <button className="icon-btn ghost" onClick={prev} aria-label="Previous event" title="Previous event">
            <svg viewBox="0 0 24 24"><path d="M6 5h2v14H6zM20 5L9 12l11 7z" fill="currentColor" /></svg>
          </button>
          <button className="icon-btn" onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>
            {playing ? (
              <svg viewBox="0 0 24 24"><path d="M7 5h3v14H7zM14 5h3v14h-3z" fill="currentColor" /></svg>
            ) : t >= makespan ? (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M4 12a8 8 0 1 0 2.3-5.7" strokeLinecap="round" /><path d="M4 4v4h4" strokeLinecap="round" strokeLinejoin="round" /></svg>
            ) : (
              <svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z" fill="currentColor" /></svg>
            )}
          </button>
          <button className="icon-btn ghost" onClick={next} aria-label="Next event" title="Next event">
            <svg viewBox="0 0 24 24"><path d="M16 5h2v14h-2zM4 5l11 7-11 7z" fill="currentColor" /></svg>
          </button>
        </div>
        <input
          className="scrubber"
          type="range"
          min="0"
          max={makespan}
          step="0.01"
          value={t}
          onChange={(e) => seek(parseFloat(e.target.value))}
          style={{ '--p': `${(t / makespan) * 100}%` }}
          aria-label="Simulation time"
        />
        <div className="clock">
          t = <b>{Math.floor(t)}</b>
          <span className="muted"> / {makespan}</span>
        </div>
        <div className="seg" role="group" aria-label="Playback speed">
          {SPEEDS.map((s) => (
            <button key={s} className={speed === s ? 'is-on' : ''} onClick={() => setSpeed(s)}>
              {s}×
            </button>
          ))}
        </div>
        <div className="seg" role="group" aria-label="Chart view">
          <button className={view === 'timeline' ? 'is-on' : ''} onClick={() => setView('timeline')}>Timeline</button>
          <button className={view === 'lanes' ? 'is-on' : ''} onClick={() => setView('lanes')}>Per process</button>
        </div>
      </div>

      {view === 'timeline' ? (
        <div className={`gantt__scroll ${gantt.length > 22 ? 'is-wide' : ''}`}>
          <div className="gantt__track">
            {gantt.map((g, i) => {
              const len = g.end - g.start
              const prog = Math.max(0, Math.min(1, (t - g.start) / len))
              const isRunning = running === g
              const sl = slices[i]
              return (
                <div
                  key={i}
                  className={`gblock ${g.pid == null ? 'is-idle' : ''} ${isRunning ? 'is-running' : ''} ${prog >= 1 ? 'is-past' : ''}`}
                  style={{ flexGrow: len, '--c': colorFor(g.pid) || 'transparent' }}
                  onClick={() => seek(g.start)}
                >
                  <div className="gblock__fill" style={{ transform: `scaleX(${prog})` }} />
                  <span className="gblock__label" style={{ opacity: prog > 0 ? 1 : 0.4 }}>
                    {g.pid == null ? (len >= 2 ? `Idle · ${len}` : 'Idle') : g.label}
                  </span>
                  {isRunning && <span className="playhead" style={{ left: `${prog * 100}%` }} />}
                  <span className="gblock__tick">{g.start}</span>
                  {i === gantt.length - 1 && <span className="gblock__tick is-end">{g.end}</span>}
                  <div className="tip" role="tooltip">
                    <b>{g.pid == null ? 'CPU idle' : g.label}</b>
                    <span>{g.start} → {g.end} · {len} unit{len > 1 ? 's' : ''}</span>
                    {sl && <span>Slice {sl.n} of {sl.of} · {sl.left === 0 ? 'finishes here' : `${sl.left} left after`}</span>}
                    {g.pid == null && <span>No process in the ready queue</span>}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      ) : (
        <Lanes result={result} t={t} seek={seek} />
      )}

      <div className="legend-row">
        {rows.map((r) => (
          <span key={r.pid} className="legend-item">
            <i style={{ background: colorFor(r.pid) }} /> P{r.pid}
          </span>
        ))}
        <span className="legend-item">
          <i className="sw-idle" /> CPU idle{idleTotal ? ` (${idleTotal} unit${idleTotal > 1 ? 's' : ''})` : ': none'}
        </span>
        {view === 'lanes' && (
          <>
            <span className="legend-item"><i className="sw-wait" /> Waiting</span>
            <span className="legend-item"><i className="sw-arrive" /> Arrival</span>
          </>
        )}
        <span className="legend-hint">Click a block to jump there · hover for details</span>
      </div>

      <div className="live">
        <div className="live__cell">
          <span className="live__label">CPU</span>
          {running ? (
            running.pid == null ? (
              <span className="chip chip--idle">Idle</span>
            ) : (
              <span className="chip chip--run" style={{ '--c': colorFor(running.pid) }}>
                <i className="pulse" /> {running.label}
              </span>
            )
          ) : (
            <span className="chip chip--idle">Finished</span>
          )}
        </div>
        <LiveCell label="Ready queue" list={waiting} />
        <LiveCell label="Not arrived" list={notArrived} ghost />
        <LiveCell label="Completed" list={done} doneMark />
      </div>
    </div>
  )
}

function LiveCell({ label, list, ghost, doneMark }) {
  return (
    <div className="live__cell">
      <span className="live__label">{label}</span>
      <div className="chips">
        {list.length ? (
          list.map((r) => (
            <span
              key={r.pid}
              className={`chip ${ghost ? 'chip--ghost' : ''} ${doneMark ? 'chip--done' : ''}`}
              style={{ '--c': colorFor(r.pid) }}
            >
              {doneMark ? '✓ ' : ''}P{r.pid}
            </span>
          ))
        ) : (
          <span className="muted">—</span>
        )}
      </div>
    </div>
  )
}

function Lanes({ result, t, seek }) {
  const { gantt, rows, makespan } = result
  const pct = (x) => `${(x / makespan) * 100}%`
  const step = makespan <= 30 ? 1 : makespan <= 80 ? 5 : 10
  const ticks = []
  for (let i = 0; i <= makespan; i += step) ticks.push(i)
  if (ticks[ticks.length - 1] !== makespan) ticks.push(makespan)
  const idle = gantt.filter((g) => g.pid == null)

  return (
    <div className="lanes">
      {[...rows, ...(idle.length ? [{ pid: null }] : [])].map((r) => (
        <div className="lane" key={r.pid ?? 'idle'}>
          <span className="lane__name">
            {r.pid == null ? <span className="muted">Idle</span> : <span className="pid-chip" style={{ '--c': colorFor(r.pid) }}>P{r.pid}</span>}
          </span>
          <div className="lane__track" onClick={(e) => {
            const b = e.currentTarget.getBoundingClientRect()
            seek(((e.clientX - b.left) / b.width) * makespan)
          }}>
            {ticks.map((x) => <span key={x} className="lane__grid" style={{ left: pct(x) }} />)}
            {r.pid != null && (
              <>
                <span className="lane__wait" style={{ left: pct(r.at), width: pct(Math.min(r.ct, Math.max(t, r.at)) - r.at) }} />
                <span className="lane__arrive" style={{ left: pct(r.at) }} title={`Arrives at ${r.at}`} />
              </>
            )}
            {(r.pid == null ? idle : gantt.filter((g) => g.pid === r.pid)).map((g, i) => {
              const prog = Math.max(0, Math.min(1, (t - g.start) / (g.end - g.start)))
              return (
                <span
                  key={i}
                  className={`lane__run ${r.pid == null ? 'is-idle' : ''}`}
                  style={{ left: pct(g.start), width: pct(g.end - g.start), '--c': colorFor(r.pid) }}
                  title={`${g.label}: ${g.start} → ${g.end}`}
                >
                  <i style={{ transform: `scaleX(${prog})` }} />
                </span>
              )
            })}
            {r.pid != null && t >= r.ct && <span className="lane__done" style={{ left: pct(r.ct) }}>✓ {r.ct}</span>}
          </div>
        </div>
      ))}
      <div className="lane lane--axis">
        <span />
        <div className="lane__axis">
          {ticks.map((x) => <span key={x} style={{ left: pct(x) }}>{x}</span>)}
        </div>
      </div>
      <span className="lanes__playhead" style={{ '--x': t / makespan }}>
        <b>{Math.floor(t)}</b>
      </span>
    </div>
  )
}
