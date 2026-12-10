import { useQuery } from '@tanstack/react-query'
import { cardsRepository } from '@/data/repositories/cards'
import { foldersRepository } from '@/data/repositories/folders'
import { subjectsRepository } from '@/data/repositories/subjects'

export const keys = {
  folders: ['folders'] as const,
  folder: (id: string) => ['folder', id] as const,
  subjects: (folderId: string) => ['subjects', folderId] as const,
  cards: (folderId: string) => ['cards', folderId] as const,
}

export const useFolders = () => useQuery({ queryKey: keys.folders, queryFn: () => foldersRepository.list() })

export const useFolder = (folderId: string, userId: string) =>
  useQuery({
    queryKey: keys.folder(folderId),
    queryFn: () => foldersRepository.get(folderId, userId),
    enabled: folderId !== '' && userId !== '',
  })

export const useSubjects = (folderId: string) =>
  useQuery({ queryKey: keys.subjects(folderId), queryFn: () => subjectsRepository.list(folderId), enabled: folderId !== '' })

export const useCards = (folderId: string) =>
  useQuery({ queryKey: keys.cards(folderId), queryFn: () => cardsRepository.listByFolder(folderId), enabled: folderId !== '' })
