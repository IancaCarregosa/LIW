import { supabase } from '@/data/supabase'
import { RepositoryError, toRepositoryError } from '@/data/errors'
import { mapSubject } from '@/data/mappers'
import type { Subject } from '@/domain/types'

const DUPLICATE = 'Já existe um assunto com esse nome nesta pasta.'

export const subjectsRepository = {
  async list(folderId: string): Promise<Subject[]> {
    const { data, error } = await supabase
      .from('subjects')
      .select('id, folder_id, name')
      .eq('folder_id', folderId)
      .order('name', { ascending: true })
    if (error) throw toRepositoryError(error, 'Não foi possível carregar os assuntos.')
    return (data ?? []).map(mapSubject)
  },

  async create(folderId: string, name: string): Promise<Subject> {
    const { data, error } = await supabase
      .from('subjects')
      .insert({ folder_id: folderId, name: name.trim() })
      .select('id, folder_id, name')
      .single()
    if (error) {
      throw error.code === '23505' ? new RepositoryError(DUPLICATE) : toRepositoryError(error, 'Não foi possível criar o assunto.')
    }
    return mapSubject(data)
  },

  async rename(subjectId: string, name: string): Promise<void> {
    const { data, error } = await supabase
      .from('subjects')
      .update({ name: name.trim() })
      .eq('id', subjectId)
      .select('id')
    if (error) {
      throw error.code === '23505' ? new RepositoryError(DUPLICATE) : toRepositoryError(error, 'Não foi possível salvar o assunto.')
    }
    if (!data || data.length === 0) throw new RepositoryError('Você não tem permissão para esta ação.')
  },

  async remove(subjectId: string): Promise<void> {
    const { data, error } = await supabase.from('subjects').delete().eq('id', subjectId).select('id')
    if (error) throw toRepositoryError(error, 'Não foi possível excluir o assunto.')
    if (!data || data.length === 0) throw new RepositoryError('Você não tem permissão para esta ação.')
  },
}
