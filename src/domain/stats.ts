import type { SessionAnswer } from '@/domain/session'

export type SubjectStat = {
  subjectId: string
  total: number
  correct: number
  partial: number
  wrong: number
  /** (erros + 0,5 × parciais) / respostas */
  errorRate: number
}

export function errorRate(c: { partial: number; wrong: number }, total: number): number {
  return total === 0 ? 0 : (c.wrong + 0.5 * c.partial) / total
}

/** Estatística por assunto, da maior taxa de erro para a menor. */
export function subjectStats(answers: readonly SessionAnswer[]): SubjectStat[] {
  const map = new Map<string, SubjectStat>()
  for (const a of answers) {
    const stat = map.get(a.subjectId) ?? { subjectId: a.subjectId, total: 0, correct: 0, partial: 0, wrong: 0, errorRate: 0 }
    stat.total++
    stat[a.result]++
    map.set(a.subjectId, stat)
  }
  const stats = [...map.values()].map((s) => ({ ...s, errorRate: errorRate(s, s.total) }))
  return stats.sort(
    (a, b) => b.errorRate - a.errorRate || b.wrong - a.wrong || b.total - a.total || a.subjectId.localeCompare(b.subjectId),
  )
}