import { ALGORITHMS } from '../algorithms/index.js'

const ICONS = {
  fcfs: (
    <path d="M4 7h10M4 12h14M4 17h7" strokeLinecap="round" />
  ),
  sjf: (
    <>
      <path d="M4 17h4M4 12h9M4 7h16" strokeLinecap="round" />
      <path d="M17 14l3 3-3 3" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  priority: (
    <>
      <path d="M12 4l7 4v5c0 4-3 6.5-7 7-4-.5-7-3-7-7V8l7-4z" strokeLinejoin="round" />
      <path d="M12 9v4M12 16h.01" strokeLinecap="round" />
    </>
  ),
  rr: (
    <>
      <path d="M20 12a8 8 0 1 1-2.34-5.66" strokeLinecap="round" />
      <path d="M20 4v4h-4" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
}

export default function AlgorithmPicker({ value, onChange }) {
  return (
    <div className="algo-grid" role="radiogroup" aria-label="Scheduling algorithm">
      {ALGORITHMS.map((a) => {
        const active = value === a.id
        return (
          <button
            key={a.id}
            role="radio"
            aria-checked={active}
            className={`algo-card ${active ? 'is-active' : ''}`}
            onClick={() => onChange(a.id)}
          >
            <div className="algo-card__top">
              <span className="algo-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  {ICONS[a.id]}
                </svg>
              </span>
              <kbd className="algo-key">{a.key}</kbd>
            </div>
            <div className="algo-card__name">{a.short}</div>
            <div className="algo-card__full">{a.name}</div>
            <p className="algo-card__blurb">{a.blurb}</p>
            <div className="algo-card__rule">{a.rule}</div>
          </button>
        )
      })}
    </div>
  )
}
