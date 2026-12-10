import { LIMITS } from '@/domain/limits'

type Options = {
  subjectNames: string[]
  /** Dono pode criar assuntos novos; convidado só usa os existentes. */
  canCreateSubjects: boolean
}

const EXAMPLE = `{
  "version": 1,
  "cards": [
    { "subject": "Citologia", "type": "true_false",
      "prompt": "A mitocôndria produz ATP.", "correct": true,
      "explanation": "Opcional." },
    { "subject": "Citologia", "type": "multiple_choice",
      "prompt": "Quais são organelas?",
      "options": [
        { "text": "Ribossomo", "correct": true },
        { "text": "Parede celular", "correct": false }
      ] },
    { "subject": "Genética", "type": "written",
      "prompt": "Defina alelo.",
      "answer": "Cada uma das formas alternativas de um gene." }
  ]
}`

/** Prompt que o usuário cola na IA de sua preferência, junto com o material de estudo. */
export function buildImportPrompt({ subjectNames, canCreateSubjects }: Options): string {
  const list = subjectNames.map((n) => `"${n}"`).join(', ')
  const subjectRule = canCreateSubjects
    ? subjectNames.length > 0
      ? `- "subject" é o assunto da pergunta. Reutilize estes assuntos quando fizerem sentido: ${list}. Se nenhum servir, crie um nome curto para o assunto.`
      : '- "subject" é o assunto da pergunta, com um nome curto (ex.: "Citologia").'
    : `- "subject" deve ser EXATAMENTE um destes assuntos (não crie novos): ${list}.`

  return `Transforme o material de estudo que estou enviando em perguntas de flashcards.

Responda SOMENTE com um JSON válido: sem texto antes ou depois e sem cercas de markdown (\`\`\`).

Formato:
${EXAMPLE}

Tipos de pergunta:
- "true_false": use "correct" (true ou false).
- "multiple_choice": use "options", cada uma com "text" e "correct" (true ou false).
- "written": use "answer" com o gabarito em texto.

Regras:
- No máximo ${LIMITS.importMaxCards} perguntas.
${subjectRule}
- Múltipla escolha: de ${LIMITS.optionsMin} a ${LIMITS.optionsMax} alternativas, com pelo menos uma correta.
- "prompt", alternativas e gabaritos em texto simples, sem HTML nem markdown, e nunca vazios.
- "explanation" é opcional.
- Escreva no mesmo idioma do material e não repita perguntas.
- Baseie-se apenas no material enviado.`
}
