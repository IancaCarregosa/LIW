/**
 * Comparação visual da resposta dissertativa (apoio ao usuário; nunca define o resultado).
 * Ignora maiúsculas, pontuação e espaços extras. Diferenças só de acento casam a palavra,
 * mas são sinalizadas à parte.
 */

export type WordStatus = 'match' | 'accent' | 'missing' | 'extra'
export type Segment = { text: string; status: 'plain' | WordStatus }

export type WordDiff = {
  /** Gabarito, com cada palavra marcada como match, accent ou missing. */
  expected: Segment[]
  /** Resposta digitada, com cada palavra marcada como match, accent ou extra. */
  typed: Segment[]
  counts: { match: number; accent: number; missing: number; extra: number }
}

type Token = { text: string; key: string; accentKey: string; start: number; end: number }

const WORD = /[\p{L}\p{N}]+/gu

const stripAccents = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC')

function tokenize(text: string): Token[] {
  const tokens: Token[] = []
  for (const m of text.matchAll(WORD)) {
    const raw = m[0]
    const lower = raw.normalize('NFC').toLowerCase()
    tokens.push({ text: raw, key: stripAccents(lower), accentKey: lower, start: m.index, end: m.index + raw.length })
  }
  return tokens
}

/** Subsequência comum mais longa entre duas listas de chaves; devolve pares [i, j] casados. */
function lcsPairs(a: string[], b: string[]): [number, number][] {
  const n = a.length
  const m = b.length
  const w = m + 1
  const dp = new Uint32Array((n + 1) * w)
  const get = (i: number, j: number) => dp[i * w + j] ?? 0

  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i * w + j] = a[i] === b[j] ? get(i + 1, j + 1) + 1 : Math.max(get(i + 1, j), get(i, j + 1))
    }
  }

  const pairs: [number, number][] = []
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      pairs.push([i, j])
      i++
      j++
    } else if (get(i + 1, j) >= get(i, j + 1)) {
      i++
    } else {
      j++
    }
  }
  return pairs
}

function toSegments(text: string, tokens: Token[], statusOf: (index: number) => WordStatus): Segment[] {
  const out: Segment[] = []
  let cursor = 0
  tokens.forEach((t, i) => {
    if (t.start > cursor) out.push({ text: text.slice(cursor, t.start), status: 'plain' })
    out.push({ text: t.text, status: statusOf(i) })
    cursor = t.end
  })
  if (cursor < text.length) out.push({ text: text.slice(cursor), status: 'plain' })
  return out
}

export function diffWords(expectedText: string, typedText: string): WordDiff {
  const expectedTokens = tokenize(expectedText)
  const typedTokens = tokenize(typedText)
  const pairs = lcsPairs(
    expectedTokens.map((t) => t.key),
    typedTokens.map((t) => t.key),
  )

  const expectedStatus = new Map<number, WordStatus>()
  const typedStatus = new Map<number, WordStatus>()
  const counts = { match: 0, accent: 0, missing: 0, extra: 0 }

  for (const [i, j] of pairs) {
    const sameAccents = expectedTokens[i]?.accentKey === typedTokens[j]?.accentKey
    const status: WordStatus = sameAccents ? 'match' : 'accent'
    expectedStatus.set(i, status)
    typedStatus.set(j, status)
    counts[status]++
  }
  counts.missing = expectedTokens.length - pairs.length
  counts.extra = typedTokens.length - pairs.length

  return {
    expected: toSegments(expectedText, expectedTokens, (i) => expectedStatus.get(i) ?? 'missing'),
    typed: toSegments(typedText, typedTokens, (j) => typedStatus.get(j) ?? 'extra'),
    counts,
  }
}