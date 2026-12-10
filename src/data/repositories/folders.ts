import { z } from 'zod'
import { supabase } from '@/data/supabase'
import { toRepositoryError, RepositoryError } from '@/data/errors'
import { mapFolder } from '@/data/mappers'
import type { Folder, FolderRole } from '@/domain/types'

const memberRow = z.object({ user_id: z.string(), can_create: z.boolean() })

export type FolderInput = { name: string; color: string }

export const foldersRepository = {
  async list(): Promise<Folder[]> {
    const { data, error } = await supabase
      .from('folders')
      .select('id, name, color, owner_id')
      .order('name', { ascending: true })
    if (error) throw toRepositoryError(error, 'Não foi possível carregar as pastas.')
    return (data ?? []).map(mapFolder)
  },

  async get(folderId: string, userId: string): Promise<{ folder: Folder; role: FolderRole } | null> {
    const { data, error } = await supabase
      .from('folders')
      .select('id, name, color, owner_id, folder_members(user_id, can_create)')
      .eq('id', folderId)
      .maybeSingle()
    if (error) throw toRepositoryError(error, 'Não foi possível carregar a pasta.')
    if (!data) return null
    const folder = mapFolder(data)
    const members = z.array(memberRow).parse((data as { folder_members?: unknown }).folder_members ?? [])
    const mine = members.find((m) => m.user_id === userId)
    const isOwner = folder.ownerId === userId
    return { folder, role: { isOwner, canCreate: isOwner || (mine?.can_create ?? false) } }
  },

  async create(input: FolderInput, ownerId: string): Promise<Folder> {
    const { data, error } = await supabase
      .from('folders')
      .insert({ owner_id: ownerId, name: input.name.trim(), color: input.color })
      .select('id, name, color, owner_id')
      .single()
    if (error) throw toRepositoryError(error, 'Não foi possível criar a pasta.')
    return mapFolder(data)
  },

  async update(folderId: string, input: FolderInput): Promise<void> {
    const { data, error } = await supabase
      .from('folders')
      .update({ name: input.name.trim(), color: input.color })
      .eq('id', folderId)
      .select('id')
    if (error) throw toRepositoryError(error, 'Não foi possível salvar a pasta.')
    if (!data || data.length === 0) throw new RepositoryError('Você não tem permissão para esta ação.')
  },

  async remove(folderId: string): Promise<void> {
    const { data, error } = await supabase.from('folders').delete().eq('id', folderId).select('id')
    if (error) throw toRepositoryError(error, 'Não foi possível excluir a pasta.')
    if (!data || data.length === 0) throw new RepositoryError('Você não tem permissão para esta ação.')
  },
}
