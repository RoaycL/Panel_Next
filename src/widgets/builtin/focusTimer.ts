export interface FocusConfig {
  focusMinutes: number
  breakMinutes: number
}

export interface FocusTimer {
  phase: 'focus' | 'break'
  status: 'ready' | 'running' | 'paused' | 'done'
  duration: number
  remaining: number
  deadline: number
  day: string
  completed: number
}

export function newTimer(): FocusTimer {
  return { phase: 'focus', status: 'ready', duration: 0, remaining: 0, deadline: 0, day: '', completed: 0 }
}

export function isFocusTimer(value: unknown): value is FocusTimer {
  if (!value || typeof value !== 'object')
    return false
  const s = value as FocusTimer
  return (s.phase === 'focus' || s.phase === 'break')
    && ['ready', 'running', 'paused', 'done'].includes(s.status)
    && typeof s.day === 'string' && (s.day === '' || /^\d{4}-\d{1,2}-\d{1,2}$/.test(s.day))
    && Number.isSafeInteger(s.completed) && s.completed >= 0
    && Number.isSafeInteger(s.duration) && s.duration >= 0 && s.duration <= 120 * 60_000
    && Number.isSafeInteger(s.remaining) && s.remaining >= 0 && s.remaining <= s.duration
    && Number.isSafeInteger(s.deadline) && s.deadline >= 0 && s.deadline <= 8.64e15
    && (s.status === 'running' ? s.deadline > 0 : s.deadline === 0)
    && (s.status === 'paused' || s.status === 'running' ? s.remaining > 0 : s.remaining === 0)
}

function localDay(ms: number) {
  const d = new Date(ms)
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-')
}

export function completedToday(timer: FocusTimer, now: number) {
  return timer.day === localDay(now) ? timer.completed : 0
}

export function durationMs(timer: FocusTimer, config: FocusConfig) {
  // Editing preferences changes the next run, never an active deadline.
  return timer.duration || (timer.phase === 'focus' ? config.focusMinutes : config.breakMinutes) * 60_000
}

export function remainingMs(timer: FocusTimer, config: FocusConfig, now: number) {
  if (timer.status === 'ready') return durationMs(timer, config)
  if (timer.status !== 'running') return timer.remaining
  return Math.max(0, Math.min(timer.remaining, timer.deadline - now))
}

export function formatTimer(ms: number) {
  const seconds = Math.ceil(ms / 1000)
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

// Completing a run and recording the count are one persisted state transition.
// Reopening the tab after midnight credits the actual local finish date.
export function settleTimer(timer: FocusTimer, now: number): FocusTimer {
  if (timer.status !== 'running' || now < timer.deadline)
    return timer
  const done: FocusTimer = { ...timer, status: 'done', remaining: 0, deadline: 0 }
  if (timer.phase === 'focus') {
    done.day = localDay(timer.deadline)
    done.completed = completedToday(timer, timer.deadline) + 1
  }
  return done
}

export type TimerAction = 'toggle' | 'reset' | 'skip'

export function changeTimer(timer: FocusTimer, action: TimerAction, config: FocusConfig, now: number): FocusTimer {
  const current = settleTimer(timer, now)
  const nextPhase = current.phase === 'focus' ? 'break' : 'focus'
  const ready: FocusTimer = {
    ...newTimer(), phase: current.phase, day: current.day, completed: current.completed,
  }
  if (action === 'reset') return ready
  if (action === 'skip') return { ...ready, phase: nextPhase }
  // A pause click landing on the deadline must not start the next run.
  if (current !== timer) return current
  if (timer.status === 'running')
    return { ...timer, status: 'paused', deadline: 0, remaining: remainingMs(timer, config, now) }

  const start: FocusTimer = timer.status === 'done' ? { ...ready, phase: nextPhase } : timer
  const remaining = remainingMs(start, config, now)
  return { ...start, status: 'running', duration: durationMs(start, config), deadline: now + remaining, remaining }
}
