import type { Card, Result } from '@/domain/types'

/** Resultado de uma pergunta, quando o usuário já sabe se acertou. */
export type AnswerInput = { result: Result; typedAnswer: string | null }

export type QuestionProps<T extends Card['type']> = {
  card: Extract<Card, { type: T }>
  /** Chamado quando o resultado fica definido (a sessão decide o que vem depois). */
  onAnswered: (answer: AnswerInput) => void
}