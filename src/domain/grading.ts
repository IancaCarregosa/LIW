import type { McOption, Result } from '@/domain/types'

export type ObjectiveResult = Extract<Result, 'correct' | 'wrong'>

export function gradeTrueFalse(correctAnswer: boolean, selected: boolean): ObjectiveResult {
  return correctAnswer === selected ? 'correct' : 'wrong'
}

/**
 * Múltipla escolha: acerta somente quando o conjunto marcado é exatamente o conjunto de corretas.
 * (Marcar uma errada ou deixar de marcar uma correta é erro.)
 */
export function gradeMultipleChoice(options: readonly McOption[], selectedIds: Iterable<string>): ObjectiveResult {
  const selected = new Set(selectedIds)
  const allMatch = options.every((o) => selected.has(o.id) === o.correct)
  return allMatch && selected.size > 0 ? 'correct' : 'wrong'
}