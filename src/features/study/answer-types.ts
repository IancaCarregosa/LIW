import type { Card, Result } from '@/domain/types'

/** Resultado entregue por uma tela de pergunta quando o usuário conclui a resposta. */
export type AnswerInput = { result: Result; typedAnswer: string | null }

export type QuestionProps<T extends Card['type']> = {
  card: Extract<Card, { type: T }>
  onDone: (answer: AnswerInput) => void
}