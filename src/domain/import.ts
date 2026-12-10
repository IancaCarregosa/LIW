import { z } from 'zod'
import { parseCardContent } from '@/domain/card'
import { LIMITS } from '@/domain/limits'
import { normalizeName, normalizePrompt } from '@/domain/normalize'
import type { CardContent, Subject } from '@/domain/types'

export type ImportContext = {
  subjects: Pick<Subject, 'id' | 'name'>[]
  /** Só o dono cria assuntos pela importação. */
  canCreateSubjects: boolean
  existingPrompts: { subjectId: string; prompt: string }[]
}

export type ImportItem = {
  /** Posição no arquivo (começa em 1). */
  index: number
  subject: string
  subjectIsNew: boolean
  content: CardContent
  isDuplicate: boolean
}

export type ImportItemError = { index: number; message: string }

export type ImportResult =
  | { ok: false; fatal: string }
  | { ok: true; items: ImportItem[]; errors: ImportItemError[]; newSubjects: string[] }

const requiredText = (max: number, label: string) =>
  z
    .string({ error: `${label}: deve ser um texto.` })
    .trim()
    .min(1, `${label}: não pode ficar vazio.`)
    .max(max, `${label}: use até ${max} caracteres.`)

const base = {
  subject: requiredText(LIMITS.subjectName, 'assunto').transform((v) => v.replace(/\s+/g, ' ')),
  prompt: requiredText(LIMITS.prompt, 'enunciado'),
  explanation: z.string({ error: 'explanation: deve ser um texto.' }).nullish(),
}

const itemSchema = z.discriminatedUnion(
  'type',
  [
    z.object({ ...base, type: z.literal('true_false'), correct: z.boolean({ error: 'correct: deve ser true ou false.' }) }),
    z.object({ ...base, type: z.literal('written'), answer: requiredText(LIMITS.answerText, 'answer') }),
    z.object({
      ...base,
      type: z.literal('multiple_choice'),
      options: z
        .array(
          z.object({
            text: requiredText(LIMITS.optionText, 'alternativa'),
            correct: z.boolean({ error: 'alternativa: "correct" deve ser true ou false.' }),
          }),
          { error: 'options: deve ser uma lista de alternativas.' },
        )
        .min(LIMITS.optionsMin, `options: informe pelo menos ${LIMITS.optionsMin} alternativas.`)
        .max(LIMITS.optionsMax, `options: use no máximo ${LIMITS.optionsMax} alternativas.`),
    }),
  ],
  { error: 'type: use "true_false", "multiple_choice" ou "written".' },
)

type RawItem = z.infer<typeof itemSchema>

/** Remove cercas de markdown (```json ... ```) que algumas IAs adicionam ao redor do JSON. */
export function stripCodeFence(raw: string): string {
  const trimmed = raw.trim()
  const match = /^```[a-zA-Z]*\s*\n([\s\S]*?)\n?```$/.exec(trimmed)
  return match?.[1] !== undefined ? match[1].trim() : trimmed
}

function toContent(item: RawItem): CardContent {
  const common = { prompt: item.prompt, explanation: item.explanation ?? null }
  switch (item.type) {
    case 'true_false':
      return parseCardContent({ ...common, type: 'true_false', answer: { correct: item.correct } })
    case 'written':
      return parseCardContent({ ...common, type: 'written', answer: { text: item.answer } })
    case 'multiple_choice':
      return parseCardContent({
        ...common,
        type: 'multiple_choice',
        answer: { options: item.options.map((o, i) => ({ id: String(i + 1), text: o.text, correct: o.correct })) },
      })
  }
}

function describeIssue(error: z.ZodError): string {
  const issue = error.issues[0]
  if (!issue) return 'Item inválido.'
  const field = issue.path.length > 0 ? issue.path.join('.') : ''
  // Mensagens já trazem o nome do campo; senão, prefixa o caminho.
  return issue.message.includes(':') || field === '' ? issue.message : `${field}: ${issue.message}`
}

export function parseImport(rawText: string, ctx: ImportContext): ImportResult {
  if (new TextEncoder().encode(rawText).length > LIMITS.importMaxBytes) {
    return { ok: false, fatal: 'O arquivo excede o limite de 1 MB.' }
  }

  let json: unknown
  try {
    json = JSON.parse(stripCodeFence(rawText))
  } catch {
    return { ok: false, fatal: 'O conteúdo não é um JSON válido. Peça à IA para devolver somente o JSON.' }
  }

  if (typeof json !== 'object' || json === null || Array.isArray(json)) {
    return { ok: false, fatal: 'Formato não reconhecido: esperado um objeto com "version" e "cards".' }
  }
  const root = json as Record<string, unknown>
  if (root.version !== 1) {
    return { ok: false, fatal: 'Versão não suportada: o arquivo deve ter "version": 1.' }
  }
  if (!Array.isArray(root.cards)) {
    return { ok: false, fatal: 'O campo "cards" deve ser uma lista de perguntas.' }
  }
  if (root.cards.length === 0) {
    return { ok: false, fatal: 'O arquivo não contém perguntas.' }
  }
  if (root.cards.length > LIMITS.importMaxCards) {
    return {
      ok: false,
      fatal: `O arquivo tem ${root.cards.length} perguntas. O máximo é ${LIMITS.importMaxCards} por importação.`,
    }
  }

  const subjectByName = new Map(ctx.subjects.map((s) => [normalizeName(s.name), s]))
  const seenNewSubjects = new Map<string, string>()
  // prompts já vistos por assunto (chave = id do assunto ou nome normalizado, se novo)
  const seenPrompts = new Map<string, Set<string>>()
  for (const p of ctx.existingPrompts) {
    const set = seenPrompts.get(p.subjectId) ?? new Set<string>()
    set.add(normalizePrompt(p.prompt))
    seenPrompts.set(p.subjectId, set)
  }

  const items: ImportItem[] = []
  const errors: ImportItemError[] = []

  root.cards.forEach((raw: unknown, i) => {
    const index = i + 1
    const parsed = itemSchema.safeParse(raw)
    if (!parsed.success) {
      errors.push({ index, message: describeIssue(parsed.error) })
      return
    }
    const item = parsed.data
    if (item.type === 'multiple_choice' && !item.options.some((o) => o.correct)) {
      errors.push({ index, message: 'options: marque pelo menos uma alternativa como correta.' })
      return
    }

    const key = normalizeName(item.subject)
    const existing = subjectByName.get(key)
    if (!existing && !ctx.canCreateSubjects) {
      errors.push({
        index,
        message: `assunto "${item.subject}" não existe nesta pasta. Só o dono pode criar assuntos.`,
      })
      return
    }

    let content: CardContent
    try {
      content = toContent(item)
    } catch {
      errors.push({ index, message: 'Item inválido.' })
      return
    }

    if (!existing && !seenNewSubjects.has(key)) seenNewSubjects.set(key, item.subject)
    const bucketKey = existing ? existing.id : `new:${key}`
    const bucket = seenPrompts.get(bucketKey) ?? new Set<string>()
    const normalized = normalizePrompt(content.prompt)
    const isDuplicate = bucket.has(normalized)
    bucket.add(normalized)
    seenPrompts.set(bucketKey, bucket)

    items.push({
      index,
      subject: existing ? existing.name : (seenNewSubjects.get(key) ?? item.subject),
      subjectIsNew: !existing,
      content,
      isDuplicate,
    })
  })

  return { ok: true, items, errors, newSubjects: [...seenNewSubjects.values()] }
}

/** Converte itens validados para o formato aceito pela RPC import_cards. */
export function toImportPayload(items: ImportItem[]): Record<string, unknown>[] {
  return items.map(({ subject, content }) => {
    const common = { subject, type: content.type, prompt: content.prompt, explanation: content.explanation }
    switch (content.type) {
      case 'true_false':
        return { ...common, correct: content.answer.correct }
      case 'written':
        return { ...common, answer: content.answer.text }
      case 'multiple_choice':
        return { ...common, options: content.answer.options.map(({ text, correct }) => ({ text, correct })) }
    }
  })
}
