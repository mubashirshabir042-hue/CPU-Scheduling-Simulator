import { useEffect, useMemo, useRef, useState } from 'react'
import { ALGORITHMS, simulate } from './algorithms/index.js'
import AlgorithmPicker from './components/AlgorithmPicker.jsx'
import ProcessEditor from './components/ProcessEditor.jsx'
import GanttChart from './components/GanttChart.jsx'
import { Compare, ResultsTable, StatCards } from './components/Results.jsx'
import AlgorithmInsight from './components/AlgorithmInsight.jsx'
import Comments from './components/Comments.jsx'
import CompareTwo from './components/CompareTwo.jsx'
import { usePlayback } from './usePlayback.js'

const SAMPLE = [
  { at: 0, bt: 8, priority: 3 },
  { at: 1, bt: 4, priority: 1 },
  { at: 2, bt: 9, priority: 4 },
  { at: 3, bt: 5, priority: 2 },
]

const blank = (n) => Array.from({ length: n }, (_, i) => ({ pid: i + 1, at: '', bt: '', priority: '' }))
const fromSample = (s) => s.map((p, i) => ({ pid: i + 1, at: String(p.at), bt: String(p.bt), priority: String(p.priority) }))

const STEPS = ['Algorithm', 'Processes', 'Gantt & averages', 'Run another?']

export default function App() {
  const [algoId, setAlgoId] = useState(null)
  const [processes, setProcesses] = useState(() => fromSample(SAMPLE))
  const [quantum, setQuantum] = useState('2')
  const [errors, setErrors] = useState({})
  const [run, setRun] = useState(null) // { algoId, quantum, processes, result, all }
  const [ended, setEnded] = useState(false)
  const resultsRef = useRef(null)
  const topRef = useRef(null)

  const algo = ALGORITHMS.find((a) => a.id === algoId)
  const step = ended ? 4 : run ? 3 : algoId ? 2 : 1

  const validate = () => {
    const e = {}
    const parsed = processes.map((p, i) => {
      const at = p.at === '' ? NaN : Number(p.at)
      const bt = p.bt === '' ? NaN : Number(p.bt)
      const pr = p.priority === '' ? NaN : Number(p.priority)
      if (!Number.isInteger(at) || at < 0) e[`${i}.at`] = true
      if (!Number.isInteger(bt) || bt < 1) e[`${i}.bt`] = true
      if (algo?.needsPriority && (!Number.isInteger(pr) || pr < 0)) e[`${i}.priority`] = true
      return { pid: p.pid, at, bt, priority: pr }
    })
    const q = Number(quantum)
    if (algo?.needsQuantum && (!Number.isInteger(q) || q < 1)) e.quantum = true
    setErrors(e)
    return Object.keys(e).length ? null : { parsed, q }
  }

  const execute = () => {
    if (!algo) return
    const v = validate()
    if (!v) return
    const result = simulate(algo.id, v.parsed, v.q)
    const hasPriority = v.parsed.every((p) => Number.isInteger(p.priority))
    const q = Number.isInteger(v.q) && v.q > 0 ? v.q : 2
    const all = ALGORITHMS.filter((a) => !a.needsPriority || hasPriority).map((a) => ({
      algo: a,
      result: simulate(a.id, v.parsed, q),
    }))
    setRun({ algoId: algo.id, quantum: v.q, processes: v.parsed, result, all, hasPriority, q, inputKey: inputKeyOf(processes, quantum, algo) })
    requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  const again = () => {
    setRun(null)
    setAlgoId(null)
    topRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  const exit = () => {
    setRun(null)
    setEnded(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // keyboard: 1-4 pick algorithm, Enter runs, Y / N after results
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT' || e.metaKey || e.ctrlKey || e.altKey) {
        if (e.key === 'Enter' && e.target.tagName === 'INPUT') execute()
        return
      }
      if (ended) return
      const a = ALGORITHMS.find((x) => x.key === e.key)
      if (a) {
        setAlgoId(a.id)
        setRun(null)
      } else if (e.key === 'Enter') execute()
      else if (run && e.key.toLowerCase() === 'y') again()
      else if (run && e.key.toLowerCase() === 'n') exit()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const ranAlgo = run && ALGORITHMS.find((a) => a.id === run.algoId)
  // inputs edited after the last run -> the results on screen are outdated
  const stale = !!run && inputKeyOf(processes, quantum, ranAlgo) !== run.inputKey
  const missingCount = useMemo(() => Object.keys(errors).length, [errors])

  if (ended) {
    return (
      <div className="shell">
        <Bg />
        <div className="ended">
          <div className="ended__icon">⏻</div>
          <h1>Program terminated</h1>
          <p>You chose <kbd>N</kbd>: the scheduler has exited and returned to the normal environment.</p>
          <button className="btn btn--primary" onClick={() => setEnded(false)}>
            Start a new session
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="shell" ref={topRef}>
      <Bg />
      <header className="topbar">
        <div className="brand">
          <div className="brand__mark">
            <span /><span /><span />
          </div>
          <div>
            <div className="brand__name">Scheduler<span>Lab</span></div>
            <div className="brand__sub">CPU Scheduling Simulator</div>
          </div>
        </div>
        <div className="course">CSC203 · Operating Systems · Assignment 01</div>
      </header>

      <nav className="stepper-nav" aria-label="Progress">
        {STEPS.map((s, i) => (
          <div key={s} className={`snode ${step > i + 1 ? 'is-done' : ''} ${step === i + 1 ? 'is-on' : ''}`}>
            <span className="snode__dot">{step > i + 1 ? '✓' : i + 1}</span>
            <span className="snode__label">{s}</span>
          </div>
        ))}
      </nav>

      <section className="hero">
        <h1>
          Watch the CPU decide, <em>one time unit at a time.</em>
        </h1>
        <p>
          Pick an algorithm, enter arrival and burst times, and get an animated Gantt chart with the
          average waiting time and turn around time worked out step by step.
        </p>
      </section>

      <section className="panel">
        <div className="panel__head">
          <span className="panel__num">01</span>
          <div>
            <h2>Which algorithm do you want to run?</h2>
            <p className="muted">Press <kbd>1</kbd>–<kbd>4</kbd> or click a card.</p>
          </div>
        </div>
        <AlgorithmPicker
          value={algoId}
          onChange={(id) => {
            setAlgoId(id)
            setRun(null)
          }}
        />
      </section>

      <section className={`panel ${algo ? '' : 'is-locked'}`} aria-disabled={!algo}>
        <div className="panel__head">
          <span className="panel__num">02</span>
          <div>
            <h2>Processes {algo && <span className="tag">{algo.short}</span>}</h2>
            <p className="muted">
              {algo ? 'Enter arrival and burst time for each process.' : 'Choose an algorithm first.'}
            </p>
          </div>
          <div className="panel__actions">
            <button className="btn btn--ghost" onClick={() => setProcesses(fromSample(SAMPLE))}>
              Sample data
            </button>
            <button
              className="btn btn--ghost"
              onClick={() =>
                setProcesses((ps) =>
                  ps.map((p) => ({
                    ...p,
                    at: String(Math.floor(Math.random() * 8)),
                    bt: String(1 + Math.floor(Math.random() * 9)),
                    priority: String(1 + Math.floor(Math.random() * 5)),
                  })),
                )
              }
            >
              Randomize
            </button>
            <button className="btn btn--ghost" onClick={() => setProcesses(blank(processes.length))}>
              Clear
            </button>
          </div>
        </div>

        <ProcessEditor
          processes={processes}
          setProcesses={setProcesses}
          showPriority={!!algo?.needsPriority}
          errors={errors}
        />

        <div className="runbar">
          {algo?.needsQuantum && (
            <label className={`quantum ${errors.quantum ? 'has-error' : ''}`}>
              <span>Time quantum</span>
              <input
                inputMode="numeric"
                value={quantum}
                onChange={(e) => /^\d{0,3}$/.test(e.target.value) && setQuantum(e.target.value)}
              />
            </label>
          )}
          {missingCount > 0 && (
            <span className="err-note">
              Fix {missingCount} highlighted field{missingCount > 1 ? 's' : ''}: whole numbers, burst ≥ 1
              {algo?.needsQuantum ? ', quantum ≥ 1' : ''}.
            </span>
          )}
          <button className="btn btn--primary btn--lg" disabled={!algo} onClick={execute}>
            Run {algo ? algo.short : 'simulation'}
            <kbd className="kbd-dark">↵</kbd>
          </button>
        </div>
      </section>

      {run && (
        <section className="results" ref={resultsRef} key={JSON.stringify(run.processes) + run.algoId + run.quantum}>
          {stale && (
            <div className="stale-banner" role="alert">
              <span className="stale-banner__icon">!</span>
              <div>
                <b>Inputs changed.</b> The results below are for the previous input and are now outdated.
              </div>
              <button className="btn btn--primary" onClick={execute}>Re-run with new input</button>
            </div>
          )}
          <div className={stale ? 'is-stale' : ''}>
            <SimulationView run={run} algo={ranAlgo} />

          <div className="split">
            <div className="panel">
              <h3 className="panel__title">Per-process breakdown</h3>
              <ResultsTable result={run.result} showPriority={!!ranAlgo.needsPriority} />
            </div>
            <div className="panel">
              <h3 className="panel__title">Same input, every algorithm</h3>
              <Compare all={run.all} current={run.algoId} />
              {!run.hasPriority && <p className="muted small">Add priorities to include Priority scheduling.</p>}
              {run.algoId !== 'rr' && <p className="muted small">Round Robin compared with q = {run.q}.</p>}
            </div>
          </div>

            <CompareTwo all={run.all} currentId={run.algoId} quantum={run.q} hasPriority={run.hasPriority} />
          </div>

          <div className="panel ask">
            <div className="panel__head">
              <span className="panel__num">04</span>
              <div>
                <h2>You want to run another algorithm?</h2>
                <p className="muted">
                  <kbd>Y</kbd> goes back to step 1 · <kbd>N</kbd> ends the program
                </p>
              </div>
              <div className="panel__actions">
                <button className="btn btn--primary" onClick={again}>Yes (Y)</button>
                <button className="btn btn--ghost" onClick={exit}>No (N)</button>
              </div>
            </div>
          </div>
        </section>
      )}

      <footer className="foot">
        All algorithms tie-break by earlier arrival, then lower process number · Priority: lower number = higher priority
      </footer>
    </div>
  )
}

function inputKeyOf(processes, quantum, algo) {
  return JSON.stringify({
    p: processes.map((p) => [p.at, p.bt, algo?.needsPriority ? p.priority : '']),
    q: algo?.needsQuantum ? quantum : '',
  })
}

function SimulationView({ run, algo }) {
  const pb = usePlayback(run.result.makespan, run.result)
  const finished = pb.t >= run.result.makespan
  return (
    <>
      <div className="panel">
        <div className="panel__head">
          <span className="panel__num">03</span>
          <div>
            <h2>
              Gantt chart <span className="tag">{algo.name}{algo.needsQuantum ? ` · q = ${run.quantum}` : ''}</span>
            </h2>
            <p className="muted">Watch the execution, change the speed, step event by event, or switch to the per-process view.</p>
          </div>
          <span className={`status ${finished ? 'is-done' : ''}`}>
            <i /> {finished ? 'Simulation complete' : 'Simulating…'}
          </span>
        </div>
        <GanttChart result={run.result} pb={pb} />
      </div>

      <StatCards result={run.result} />

      <div className="panel">
        <div className="panel__head">
          <span className="panel__num">✎</span>
          <div>
            <h2>Comments on this run <span className="tag">{algo.short}</span></h2>
            <p className="muted">Generated from your input: how fast it was, whether it suits this workload, and what is recommended.</p>
          </div>
        </div>
        <Comments algo={algo} all={run.all} quantum={run.q} />
      </div>

      <div className={`panel insight-panel ${finished ? 'is-finished' : ''}`}>
        {finished && (
          <div className="complete-banner">
            <span className="complete-banner__icon">✓</span>
            <div>
              <b>Simulation complete.</b> All {run.result.rows.length} processes finished at t = {run.result.makespan}.
              {' '}Avg WT <b>{run.result.avgWt.toFixed(2)}</b> · Avg TAT <b>{run.result.avgTat.toFixed(2)}</b>.
              {' '}Here is how {algo.short} made each decision.
            </div>
          </div>
        )}
        <AlgorithmInsight algo={algo} result={run.result} quantum={run.quantum} pb={pb} />
      </div>
    </>
  )
}

function Bg() {
  return (
    <div className="bg" aria-hidden="true">
      <div className="bg__grid" />
      <div className="bg__glow a" />
      <div className="bg__glow b" />
    </div>
  )
}
