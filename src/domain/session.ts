import type { Card, Result } from '@/domain/types'

export type SessionAnswer = {
  cardId: string
  subjectId: string
  result: Result
  /** Texto digitado (somente dissertativa). */
  typedAnswer: string | null
}

export type Session = {
  queue: Card[]
  index: number
  answers: SessionAnswer[]
}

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

/** Sessão em ordem aleatória. */
export function createSession(cards: readonly Card[], rng: Rng = Math.random): Session {
  return { queue: shuffle(cards, rng), index: 0, answers: [] }
}

export function currentCard(session: Session): Card | null {
  return session.queue[session.index] ?? null
}

export function isFinished(session: Session): boolean {
  return session.index >= session.queue.length
}

/** Registra a resposta da pergunta atual e avança. */
export function recordAnswer(session: Session, input: { result: Result; typedAnswer: string | null }): Session {
  const card = currentCard(session)
  if (!card) return session
  const answer: SessionAnswer = {
    cardId: card.id,
    subjectId: card.subjectId,
    result: input.result,
    typedAnswer: input.typedAnswer,
  }
  return { ...session, index: session.index + 1, answers: [...session.answers, answer] }
}

export function summarize(answers: readonly SessionAnswer[]): Record<Result, number> & { total: number } {
  const counts = { correct: 0, partial: 0, wrong: 0, total: answers.length }
  for (const a of answers) counts[a.result]++
  return counts
}