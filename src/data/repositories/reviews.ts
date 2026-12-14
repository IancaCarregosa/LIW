import { supabase } from '@/data/supabase'
import { RepositoryError, toRepositoryError } from '@/data/errors'
import { mapProgress } from '@/data/mappers'
import { fetchAll } from '@/data/paginate'
import type { Progress, Schedule } from '@/domain/scheduler'
import type { Result } from '@/domain/types'

export type RecordReviewInput = {
  /** Gerado no cliente: reenviar a mesma resposta não duplica. */
  reviewId: string
  cardId: string
  result: Result
  typedAnswer: string | null
  answeredAt: number
  schedule: Schedule
}

export const reviewsRepository = {
  /** Grava a resposta e o agendamento em uma única transação (RPC record_review). */
  async record(input: RecordReviewInput): Promise<void> {
    const { error } = await supabase.rpc('record_review', {
      p_review_id: input.reviewId,
      p_card_id: input.cardId,
      p_result: input.result,
      p_typed_answer: input.typedAnswer,
      p_answered_at: new Date(input.answeredAt).toISOString(),
      p_schedule: input.schedule,
    })
    if (error) throw new RepositoryError('Não foi possível salvar sua resposta. Verifique a conexão e tente de novo.')
  },

  /** Progresso do usuário logado (a RLS já restringe às próprias linhas). */
  async listProgress(): Promise<Progress[]> {
    const rows = await fetchAll(
      (from, to) => supabase.from('card_progress').select('card_id, due_at, suspended').order('card_id').range(from, to),
      'Não foi possível carregar o progresso.',
    )
    return rows.map(mapProgress)
  },

  /** Devolve uma pergunta "fora da revisão" para a fila (vence agora). */
  async restore(cardId: string, userId: string): Promise<void> {
    const { data, error } = await supabase
      .from('card_progress')
      .update({ suspended: false, due_at: new Date().toISOString() })
      .eq('card_id', cardId)
      .eq('user_id', userId)
      .select('card_id')
    if (error) throw toRepositoryError(error, 'Não foi possível devolver a pergunta à revisão.')
    if (!data || data.length === 0) throw new RepositoryError('Não foi possível devolver a pergunta à revisão.')
  },
}