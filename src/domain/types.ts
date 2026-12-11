export type CardType = 'true_false' | 'multiple_choice' | 'written'

export const CARD_TYPE_LABELS: Record<CardType, string> = {
  true_false: 'Certo ou errado',
  multiple_choice: 'Múltipla escolha',
  written: 'Dissertativa',
}

export type McOption = { id: string; text: string; correct: boolean }

/** Conteúdo de uma pergunta (sem identificadores). */
export type CardContent =
  | { type: 'true_false'; prompt: string; explanation: string | null; answer: { correct: boolean } }
  | { type: 'multiple_choice'; prompt: string; explanation: string | null; answer: { options: McOption[] } }
  | { type: 'written'; prompt: string; explanation: string | null; answer: { text: string } }

export type Card = CardContent & {
  id: string
  subjectId: string
  authorId: string | null
}

export type Folder = { id: string; name: string; color: string; ownerId: string }
export type Subject = { id: string; folderId: string; name: string }

export type FolderRole = { isOwner: boolean; canCreate: boolean }

export type Result = 'correct' | 'partial' | 'wrong'

export const RESULT_LABELS: Record<Result, string> = {
  correct: 'Acertei',
  partial: 'Parcialmente',
  wrong: 'Errei',
}