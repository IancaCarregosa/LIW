import type { FolderRole } from '@/domain/types'

// Tabela da seção 4.8 do escopo. A garantia real está na RLS; isto só controla a interface.
export const canManageFolder = (role: FolderRole) => role.isOwner
export const canManageSubjects = (role: FolderRole) => role.isOwner
export const canCreateCards = (role: FolderRole) => role.isOwner || role.canCreate
export const canImportCards = canCreateCards
export const canManageMembers = (role: FolderRole) => role.isOwner

export function canEditCard(role: FolderRole, authorId: string | null, userId: string): boolean {
  if (role.isOwner) return true
  return role.canCreate && authorId !== null && authorId === userId
}
