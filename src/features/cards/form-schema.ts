import { z } from 'zod'
import { parseCardContent } from '@/domain/card'
import { LIMITS } from '@/domain/limits'
import type { Card, CardContent, CardType } from '@/domain/types'

export type OptionValues = { optId: string; text: string; correct: boolean }

export type CardFormValues = {
  type: CardType
  subjectId: string
  prompt: string
  explanation: string
  tfCorrect: 'true' | 'false'
  options: OptionValues[]
  answerText: string
}

export const cardFormSchema = z
  .object({
    type: z.enum(['true_false', 'multiple_choice', 'written']),
    subjectId: z.string().min(1, 'Escolha um assunto.'),
    prompt: z
      .string()
      .trim()
      .min(1, 'Informe o enunciado.')
      .max(LIMITS.prompt, `O enunciado deve ter até ${LIMITS.prompt} caracteres.`),
    explanation: z.string().max(LIMITS.explanation, `A explicação deve ter até ${LIMITS.explanation} caracteres.`),
    tfCorrect: z.enum(['true', 'false']),
    options: z.array(z.object({ optId: z.string(), text: z.string(), correct: z.boolean() })),
    answerText: z.string(),
  })
  .superRefine((v, ctx) => {
    if (v.type === 'written') {
      const len = v.answerText.trim().length
      if (len === 0) ctx.addIssue({ code: 'custom', path: ['answerText'], message: 'Informe o gabarito.' })
      else if (len > LIMITS.answerText) {
        ctx.addIssue({ code: 'custom', path: ['answerText'], message: `O gabarito deve ter até ${LIMITS.answerText} caracteres.` })
      }
    }
    if (v.type === 'multiple_choice') {
      v.options.forEach((o, i) => {
        const len = o.text.trim().length
        if (len === 0) ctx.addIssue({ code: 'custom', path: ['options', i, 'text'], message: 'Preencha a alternativa.' })
        else if (len > LIMITS.optionText) {
          ctx.addIssue({ code: 'custom', path: ['options', i, 'text'], message: `Use até ${LIMITS.optionText} caracteres.` })
        }
      })
      if (v.options.length < LIMITS.optionsMin || v.options.length > LIMITS.optionsMax) {
        ctx.addIssue({
          code: 'custom',
          path: ['options', 'root'],
          message: `Use de ${LIMITS.optionsMin} a ${LIMITS.optionsMax} alternativas.`,
        })
      } else if (!v.options.some((o) => o.correct)) {
        ctx.addIssue({ code: 'custom', path: ['options', 'root'], message: 'Marque pelo menos uma alternativa correta.' })
      }
    }
  })

export function newOption(): OptionValues {
  return { optId: crypto.randomUUID(), text: '', correct: false }
}

export function emptyFormValues(type: CardType = 'true_false', subjectId = ''): CardFormValues {
  return {
    type,
    subjectId,
    prompt: '',
    explanation: '',
    tfCorrect: 'true',
    options: [newOption(), newOption()],
    answerText: '',
  }
}

export function valuesFromCard(card: Card): CardFormValues {
  const values = emptyFormValues(card.type, card.subjectId)
  values.prompt = card.prompt
  values.explanation = card.explanation ?? ''
  switch (card.type) {
    case 'true_false':
      values.tfCorrect = card.answer.correct ? 'true' : 'false'
      break
    case 'multiple_choice':
      values.options = card.answer.options.map((o) => ({ optId: o.id, text: o.text, correct: o.correct }))
      break
    case 'written':
      values.answerText = card.answer.text
      break
  }
  return values
}

/** Converte os valores (já validados) do formulário no conteúdo de uma pergunta. */
export function contentFromValues(v: CardFormValues): CardContent {
  const common = { prompt: v.prompt, explanation: v.explanation }
  switch (v.type) {
    case 'true_false':
      return parseCardContent({ ...common, type: 'true_false', answer: { correct: v.tfCorrect === 'true' } })
    case 'written':
      return parseCardContent({ ...common, type: 'written', answer: { text: v.answerText } })
    case 'multiple_choice':
      return parseCardContent({
        ...common,
        type: 'multiple_choice',
        answer: { options: v.options.map((o) => ({ id: o.optId, text: o.text, correct: o.correct })) },
      })
  }
}
