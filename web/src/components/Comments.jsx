import { useMemo } from 'react'
import { buildComments } from '../algorithms/analysis.js'

const ICON = { good: '✓', ok: '≈', warn: '!', bad: '✕', info: 'i' }

export default function Comments({ algo, all, quantum }) {
  const a = useMemo(() => buildComments(algo.id, all, quantum), [algo.id, all, quantum])
  const v = a.verdict

  return (
    <div className="comments">
      <div className={`verdict verdict--${v.tone}`}>
        <span className="verdict__label">Verdict for this input</span>
        <span className="verdict__badge">{v.label}</span>
        <span className="verdict__rank">
          #{a.rank.rank}
          <small> of {a.rank.of}</small>
        </span>
        <span className="verdict__sub">by avg turnaround time</span>
        <p>{v.text}</p>
      </div>

      <div className="comments__list">
        {a.comments.map((c, i) => (
          <div key={i} className={`cmt cmt--${c.tone}`} style={{ animationDelay: `${i * 50}ms` }}>
            <span className="cmt__icon">{ICON[c.tone]}</span>
            <div>
              <b>{c.title}</b>
              <p>{c.text}</p>
            </div>
          </div>
        ))}
        <div className="cmt cmt--rec">
          <span className="cmt__icon">★</span>
          <div>
            <b>Recommendation</b>
            <p>{a.recommendation}</p>
          </div>
        </div>
      </div>
    </div>
  )
}
