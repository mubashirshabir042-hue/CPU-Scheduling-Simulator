import { useEffect, useRef, useState } from 'react'

// Shared simulation clock: the Gantt chart and the event log both follow it.
export function usePlayback(makespan, resetKey) {
  const [t, setT] = useState(0)
  const [playing, setPlaying] = useState(true)
  const [speed, setSpeed] = useState(1)
  const raf = useRef()

  useEffect(() => {
    setT(0)
    setPlaying(true)
  }, [resetKey])

  useEffect(() => {
    if (!playing) return
    const total = Math.min(9000, Math.max(2400, makespan * 300)) / speed // ms for a full run
    let last = performance.now()
    const tick = (now) => {
      const dt = now - last
      last = now
      setT((prev) => {
        const next = prev + (dt / total) * makespan
        if (next >= makespan) {
          setPlaying(false)
          return makespan
        }
        return next
      })
      raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf.current)
  }, [playing, makespan, speed])

  const toggle = () => {
    if (!playing && t >= makespan) setT(0)
    setPlaying((p) => !p)
  }
  const seek = (v) => {
    setPlaying(false)
    setT(Math.max(0, Math.min(makespan, v)))
  }

  return { t, playing, speed, setSpeed, toggle, seek }
}
