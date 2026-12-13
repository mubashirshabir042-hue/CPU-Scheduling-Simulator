import { fcfs } from './fcfs.js'
import { sjf } from './sjf.js'
import { priority } from './priority.js'
import { roundRobin } from './roundRobin.js'
import { summarize } from './common.js'

export const ALGORITHMS = [
  {
    id: 'fcfs',
    key: '1',
    short: 'FCFS',
    name: 'First Come First Serve',
    blurb: 'Earliest arrival gets the CPU and runs to completion.',
    rule: 'Order by arrival time · tie → lower PID',
    preemptive: false,
    how: [
      'Sort the processes by arrival time (tie: lower process number).',
      'Give the CPU to the first process in that order.',
      'It runs until its whole burst is finished; nobody can interrupt it.',
      'If no process has arrived yet, the CPU stays idle until the next arrival.',
    ],
    pros: 'Simple and fair in arrival order; no starvation.',
    cons: 'Convoy effect: one long job makes every short job behind it wait.',
    run: (ps) => fcfs(ps),
  },
  {
    id: 'sjf',
    key: '2',
    short: 'SJF',
    name: 'Shortest Job First',
    blurb: 'Preemptive (SRTF): shortest remaining burst always runs.',
    rule: 'Min remaining time · re-checked every unit',
    preemptive: true,
    how: [
      'At every time unit, look at all processes that have arrived and are not finished.',
      'Pick the one with the smallest remaining burst time (tie: earlier arrival).',
      'Run it for one unit, then decide again.',
      'A new arrival with a shorter remaining time preempts the running process.',
    ],
    pros: 'Gives the minimum average waiting time.',
    cons: 'Long jobs can starve, and burst times must be known in advance.',
    run: (ps) => sjf(ps),
  },
  {
    id: 'priority',
    key: '3',
    short: 'Priority',
    name: 'Priority Scheduling',
    blurb: 'Preemptive: higher priority arrival takes over the CPU.',
    rule: 'Lower number = higher priority',
    needsPriority: true,
    preemptive: true,
    how: [
      'Every process has a priority number; a lower number means a higher priority.',
      'At every time unit, the arrived process with the highest priority runs (tie: earlier arrival).',
      'A newly arrived process with a higher priority preempts the running one.',
      'The preempted process waits in the ready queue with its remaining time.',
    ],
    pros: 'Important work is served first.',
    cons: 'Low-priority processes can starve (fixed by aging).',
    run: (ps) => priority(ps),
  },
  {
    id: 'rr',
    key: '4',
    short: 'Round Robin',
    name: 'Round Robin',
    blurb: 'Each process gets a fixed time quantum, then rejoins the queue.',
    rule: 'FIFO queue · time quantum q',
    needsQuantum: true,
    preemptive: true,
    how: [
      'Arrived processes wait in a FIFO ready queue.',
      'The process at the front runs for at most one time quantum (q).',
      'If it is not finished, it goes to the back of the queue; arrivals during its slice join first.',
      'This repeats until every process is done.',
    ],
    pros: 'Fair time sharing with a good response time.',
    cons: 'Performance depends on q: too small means many context switches, too large behaves like FCFS.',
    run: (ps, q) => roundRobin(ps, q),
  },
]

export function simulate(algoId, processes, quantum) {
  const algo = ALGORITHMS.find((a) => a.id === algoId)
  return summarize(processes, algo.run(processes, quantum))
}
