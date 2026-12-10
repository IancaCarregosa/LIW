// Mesmos limites validados no banco (CHECK constraints e import_cards).
export const LIMITS = {
  folderName: 80,
  subjectName: 80,
  prompt: 2000,
  explanation: 2000,
  answerText: 4000,
  optionText: 500,
  optionsMin: 2,
  optionsMax: 6,
  importMaxCards: 100,
  importMaxBytes: 1_000_000,
} as const
