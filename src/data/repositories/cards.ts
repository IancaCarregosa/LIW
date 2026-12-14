import { supabase } from '@/data/supabase'
import { RepositoryError, toRepositoryError } from '@/data/errors'
import { CARD_COLUMNS, mapCard, mapCardRef } from '@/data/mappers'
import { fetchAll } from '@/data/paginate'
import type { Card, CardContent } from '@/domain/types'

export const cardsRepository = {
  async listByFolder(folderId: string): Promise<Card[]> {
    const rows = await fetchAll(
      (from, to) =>
        supabase
          .from('cards')
          .select(`${CARD_COLUMNS}, subjects!inner(folder_id)`)
          .eq('subjects.folder_id', folderId)
          .order('created_at', { ascending: false })
          .order('id')
          .range(from, to),
      'Não foi possível carregar as perguntas.',
    )
    return rows.map(mapCard)
  },

  /** Referências leves (id + pasta) de todas as perguntas acessíveis, para contagens. */
  async listRefs(): Promise<{ cardId: string; folderId: string }[]> {
    const rows = await fetchAll(
      (from, to) => supabase.from('cards').select('id, subjects!inner(folder_id)').order('id').range(from, to),
      'Não foi possível carregar as perguntas.',
    )
    return rows.map(mapCardRef)
  },

  async get(cardId: string): Promise<Card | null> {
    const { data, error } = await supabase.from('cards').select(CARD_COLUMNS).eq('id', cardId).maybeSingle()
    if (error) throw toRepositoryError(error, 'Não foi possível carregar a pergunta.')
    return data ? mapCard(data) : null
  },

  async create(subjectId: string, authorId: string, content: CardContent): Promise<void> {
    const { error } = await supabase.from('cards').insert({
      subject_id: subjectId,
      author_id: authorId,
      type: content.type,
      prompt: content.prompt,
      answer: content.answer,
      explanation: content.explanation,
    })
    if (error) throw toRepositoryError(error, 'Não foi possível criar a pergunta.')
  },

  async update(cardId: string, subjectId: string, content: CardContent): Promise<void> {
    const { data, error } = await supabase
      .from('cards')
      .update({
        subject_id: subjectId,
        prompt: content.prompt,
        answer: content.answer,
        explanation: content.explanation,
      })
      .eq('id', cardId)
      .select('id')
    if (error) throw toRepositoryError(error, 'Não foi possível salvar a pergunta.')
    if (!data || data.length === 0) throw new RepositoryError('Você não tem permissão para esta ação.')
  },

  async remove(cardId: string): Promise<void> {
    const { data, error } = await supabase.from('cards').delete().eq('id', cardId).select('id')
    if (error) throw toRepositoryError(error, 'Não foi possível excluir a pergunta.')
    if (!data || data.length === 0) throw new RepositoryError('Você não tem permissão para esta ação.')
  },
}