import { supabase } from '@/data/supabase'
import { RepositoryError } from '@/data/errors'

function messageFor(raw: string): string {
  if (raw.includes('import_forbidden') || raw.includes('import_unauthenticated')) {
    return 'Você não tem permissão para importar perguntas nesta pasta.'
  }
  if (raw.includes('import_too_many')) return 'O arquivo excede o máximo de 100 perguntas.'
  if (raw.includes('import_empty')) return 'O arquivo não contém perguntas.'
  const item = /import_invalid_item:(\d+)/.exec(raw)
  if (item) return `O item ${item[1]} é inválido. Nada foi importado.`
  const subject = /import_subject_missing:(.+)/.exec(raw)
  if (subject) return `O assunto "${subject[1]?.trim()}" não existe. Nada foi importado.`
  return 'Não foi possível importar as perguntas. Nada foi importado.'
}

export const importRepository = {
  /** Importa em uma única transação. Retorna quantas perguntas foram criadas. */
  async importCards(folderId: string, cards: Record<string, unknown>[]): Promise<number> {
    const { data, error } = await supabase.rpc('import_cards', { p_folder_id: folderId, p_cards: cards })
    if (error) throw new RepositoryError(messageFor(error.message))
    return typeof data === 'number' ? data : cards.length
  },
}
