import { z } from 'zod'
import { LIMITS } from '@/domain/limits'
import type { CardContent } from '@/domain/types'

const text = (max: number, label: string) =>
  z
    .string({ error: `${label} deve ser um texto.` })
    .trim()
    .min(1, `${label} não pode ficar vazio.`)
    .max(max, `${label} deve ter até ${max} caracteres.`)

const explanation = z
  .string()
  .max(LIMITS.explanation, `A explicação deve ter até ${LIMITS.explanation} caracteres.`)
  .nullish()
  .transform((v) => {
    const trimmed = v?.trim()
    return trimmed ? trimmed : null
  })

const option = z.object({
  id: z.string().min(1),
  text: text(LIMITS.optionText, 'A alternativa'),
  correct: z.boolean(),
})

/** Valida e normaliza o conteúdo de uma pergunta (formulário, banco ou importação). */
export const cardContentSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('true_false'),
    prompt: text(LIMITS.prompt, 'O enunciado'),
    explanation,
    answer: z.object({ correct: z.boolean() }),
  }),
  z.object({
    type: z.literal('multiple_choice'),
    prompt: text(LIMITS.prompt, 'O enunciado'),
    explanation,
    answer: z.object({
      options: z
        .array(option)
        .min(LIMITS.optionsMin, `Informe pelo menos ${LIMITS.optionsMin} alternativas.`)
        .max(LIMITS.optionsMax, `Use no máximo ${LIMITS.optionsMax} alternativas.`)
        .refine((opts) => opts.some((o) => o.correct), 'Marque pelo menos uma alternativa correta.'),
    }),
  }),
  z.object({
    type: z.literal('written'),
    prompt: text(LIMITS.prompt, 'O enunciado'),
    explanation,
    answer: z.object({ text: text(LIMITS.answerText, 'O gabarito') }),
  }),
])

export function parseCardContent(input: unknown): CardContent {
  return cardContentSchema.parse(input)
}
