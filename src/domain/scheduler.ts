export type Schedule = 'short' | 'long' | 'none'

export const SCHEDULE_LABELS: Record<Schedule, { label: string; hint: string }> = {
  short: { label: 'Curto prazo', hint: 'Rever em 3 minutos' },
  long: { label: 'Longo prazo', hint: 'Rever no final da fila' },
  none: { label: 'Não revisar', hint: 'Sai da fila de revisão' },
}

export const SHORT_TERM_MS = 3 * 60 * 1000

export type Progress = { cardId: string; dueAt: number; suspended: boolean }

/** Quando o card volta a vencer, dado o agendamento escolhido. Longo prazo e "não revisar" vencem na hora. */
export function dueAtFor(schedule: Schedule, answeredAt: number): number {
  return schedule === 'short' ? answeredAt + SHORT_TERM_MS : answeredAt
}

/** Card novo (sem progresso) ou vencido e não suspenso. */
export function isInReview(progress: Progress | undefined, now: number): boolean {
  if (!progress) return true
  return !progress.suspended && progress.dueAt <= now
}

/** Cards da sessão de Revisão: novos e vencidos. */
export function selectReviewCards<T extends { id: string }>(cards: readonly T[], progress: readonly Progress[], now: number): T[] {
  const byCard = new Map(progress.map((p) => [p.cardId, p]))
  return cards.filter((c) => isInReview(byCard.get(c.id), now))
}

/** Quantas revisões (novas + vencidas) cada pasta tem. Pastas sem revisões ficam com 0. */
export function countReviewByFolder(
  refs: readonly { cardId: string; folderId: string }[],
  progress: readonly Progress[],
  now: number,
): Map<string, number> {
  const byCard = new Map(progress.map((p) => [p.cardId, p]))
  const counts = new Map<string, number>()
  for (const ref of refs) {
    counts.set(ref.folderId, (counts.get(ref.folderId) ?? 0) + (isInReview(byCard.get(ref.cardId), now) ? 1 : 0))
  }
  return counts
}