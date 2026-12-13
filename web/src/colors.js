const PALETTE = [
  '#7c9cff', '#ff8fab', '#5eead4', '#fbbf24', '#c084fc', '#4ade80',
  '#fb923c', '#38bdf8', '#f472b6', '#a3e635', '#f87171', '#2dd4bf',
]

export const colorFor = (pid) => (pid == null ? null : PALETTE[(pid - 1) % PALETTE.length])
