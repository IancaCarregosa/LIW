/** Nomes de assunto: ignora maiúsculas/minúsculas e espaços extras (igual ao norm_text do banco). */
export function normalizeName(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase()
}

/** Enunciados (duplicatas): ignora maiúsculas, pontuação e espaços extras. */
export function normalizePrompt(value: string): string {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
}
