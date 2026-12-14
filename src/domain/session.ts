import { SHORT_TERM_MS, type Schedule } from '@/domain/scheduler'
import type { Card, Result } from '@/domain/types'

export type SessionMode = 'review' | 'free'

export type SessionAnswer = {
  cardId: string
  subjectId: string
  result: Result
  /** Texto digitado (somente dissertativa). */
  typedAnswer: string | null
}

type LearningEntry = { card: Card; dueAt: number }

export type Session = {
  mode: SessionMode
  /** Fila principal (o próximo está na frente). */
  pending: Card[]
  /** Cards de curto prazo aguardando vencer (só no modo Revisão). */
  learning: LearningEntry[]
  current: Card | null
  answers: SessionAnswer[]
  ended: boolean
}

export type SessionStatus = 'active' | 'waiting' | 'finished'
export type Rng = () => number

/** Fisher–Yates. `rng` injetável para testes. */
export function shuffle<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const a = out[i] as T
    out[i] = out[j] as T
    out[j] = a
  }
  return out
}

function takeEarliestLearning(learning: LearningEntry[], onlyIfDueBy: number | null) {
  let best = -1
  learning.forEach((entry, i) => {
    if (best === -1 || entry.dueAt < (learning[best] as LearningEntry).dueAt) best = i
  })
  const entry = learning[best]
  if (!entry || (onlyIfDueBy !== null && entry.dueAt > onlyIfDueBy)) return null
  return { card: entry.card, learning: learning.filter((_, i) => i !== best) }
}

/** Define a pergunta atual: curto prazo vencido primeiro; senão, o próximo da fila principal. */
export function advance(session: Session, now: number): Session {
  if (session.ended || session.current) return session

  const due = takeEarliestLearning(session.learning, now)
  if (due) return { ...session, current: due.card, learning: due.learning }

  const [next, ...rest] = session.pending
  if (next) return { ...session, current: next, pending: rest }
  return session
}

/** Sessão em ordem aleatória. */
export function createSession(cards: readonly Card[], mode: SessionMode, rng: Rng = Math.random, now: number = Date.now()): Session {
  return advance({ mode, pending: shuffle(cards, rng), learning: [], current: null, answers: [], ended: false }, now)
}

export function status(session: Session): SessionStatus {
  if (session.ended) return 'finished'
  if (session.current) return 'active'
  return session.learning.length > 0 ? 'waiting' : 'finished'
}

/** Quando o próximo card de curto prazo vence (null se não houver). */
export function nextDueAt(session: Session): number | null {
  if (session.learning.length === 0) return null
  return Math.min(...session.learning.map((l) => l.dueAt))
}

/**
 * Registra a resposta da pergunta atual, aplica o agendamento e avança.
 * `schedule` é null no modo Livre (não altera agendamento).
 */
export function answer(
  session: Session,
  input: { result: Result; typedAnswer: string | null; schedule: Schedule | null },
  now: number,
): Session {
  const card = session.current
  if (!card) return session

  const record: SessionAnswer = {
    cardId: card.id,
    subjectId: card.subjectId,
    result: input.result,
    typedAnswer: input.typedAnswer,
  }
  let next: Session = { ...session, current: null, answers: [...session.answers, record] }

  if (session.mode === 'review') {
    if (input.schedule === 'short') next = { ...next, learning: [...next.learning, { card, dueAt: now + SHORT_TERM_MS }] }
    // Longo prazo: volta para o fim da fila principal.
    if (input.schedule === 'long') next = { ...next, pending: [...next.pending, card] }
    // 'none': sai da fila.
  }
  return advance(next, now)
}

/** Na espera, traz o card de curto prazo mais próximo sem aguardar o relógio. */
export function skipWait(session: Session): Session {
  if (session.current || session.ended) return session
  const taken = takeEarliestLearning(session.learning, null)
  return taken ? { ...session, current: taken.card, learning: taken.learning } : session
}

export function endSession(session: Session): Session {
  return { ...session, current: null, ended: true }
}

export function summarize(answers: readonly SessionAnswer[]): Record<Result, number> & { total: number } {
  const counts = { correct: 0, partial: 0, wrong: 0, total: answers.length }
  for (const a of answers) counts[a.result]++
  return counts
}