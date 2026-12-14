import { z } from 'zod'
import { parseCardContent } from '@/domain/card'
import type { Progress } from '@/domain/scheduler'
import type { Card, Folder, Subject } from '@/domain/types'

const folderRow = z.object({ id: z.string(), name: z.string(), color: z.string(), owner_id: z.string() })
const subjectRow = z.object({ id: z.string(), folder_id: z.string(), name: z.string() })
const cardRow = z.object({
  id: z.string(),
  subject_id: z.string(),
  author_id: z.string().nullable(),
  type: z.string(),
  prompt: z.string(),
  answer: z.unknown(),
  explanation: z.string().nullable(),
})

export function mapFolder(row: unknown): Folder {
  const r = folderRow.parse(row)
  return { id: r.id, name: r.name, color: r.color, ownerId: r.owner_id }
}

export function mapSubject(row: unknown): Subject {
  const r = subjectRow.parse(row)
  return { id: r.id, folderId: r.folder_id, name: r.name }
}

export function mapCard(row: unknown): Card {
  const r = cardRow.parse(row)
  const content = parseCardContent({
    type: r.type,
    prompt: r.prompt,
    explanation: r.explanation,
    answer: r.answer,
  })
  return { ...content, id: r.id, subjectId: r.subject_id, authorId: r.author_id }
}

export const CARD_COLUMNS = 'id, subject_id, author_id, type, prompt, answer, explanation'

const progressRow = z.object({ card_id: z.string(), due_at: z.string(), suspended: z.boolean() })

export function mapProgress(row: unknown): Progress {
  const r = progressRow.parse(row)
  return { cardId: r.card_id, dueAt: Date.parse(r.due_at), suspended: r.suspended }
}

const cardRefRow = z.object({ id: z.string(), subjects: z.object({ folder_id: z.string() }) })

export function mapCardRef(row: unknown): { cardId: string; folderId: string } {
  const r = cardRefRow.parse(row)
  return { cardId: r.id, folderId: r.subjects.folder_id }
}