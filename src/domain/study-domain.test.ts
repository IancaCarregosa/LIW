import { diffWords } from '@/domain/diff'
import { gradeMultipleChoice, gradeTrueFalse } from '@/domain/grading'

const words = (segments: { text: string; status: string }[], status: string) =>
  segments.filter((s) => s.status === status).map((s) => s.text)

describe('diffWords', () => {
  it('resposta idêntica: tudo casa', () => {
    const d = diffWords('Cada forma alternativa de um gene.', 'cada forma alternativa de um gene')
    expect(d.counts).toEqual({ match: 6, accent: 0, missing: 0, extra: 0 })
    expect(words(d.expected, 'missing')).toEqual([])
  })

  it('ignora maiúsculas, pontuação e espaços extras', () => {
    const d = diffWords('O ATP é produzido, na mitocôndria!', '  o   atp é produzido na   mitocôndria ')
    expect(d.counts).toMatchObject({ match: 6, missing: 0, extra: 0 })
  })

  it('aponta palavras ausentes e excedentes', () => {
    const d = diffWords('a mitocôndria produz energia', 'a mitocôndria produz muita energia celular')
    expect(words(d.typed, 'extra')).toEqual(['muita', 'celular'])
    expect(d.counts).toEqual({ match: 4, accent: 0, missing: 0, extra: 2 })

    const e = diffWords('a mitocôndria produz energia', 'a produz')
    expect(words(e.expected, 'missing')).toEqual(['mitocôndria', 'energia'])
    expect(e.counts.extra).toBe(0)
  })

  it('diferença de acento casa a palavra, mas é sinalizada à parte', () => {
    const d = diffWords('Genética e célula', 'genetica e celula')
    expect(d.counts).toEqual({ match: 1, accent: 2, missing: 0, extra: 0 })
    expect(words(d.expected, 'accent')).toEqual(['Genética', 'célula'])
    expect(words(d.typed, 'accent')).toEqual(['genetica', 'celula'])
  })

  it('palavra totalmente diferente é ausente + excedente', () => {
    const d = diffWords('célula animal', 'célula vegetal')
    expect(words(d.expected, 'missing')).toEqual(['animal'])
    expect(words(d.typed, 'extra')).toEqual(['vegetal'])
  })

  it('mantém o texto original (pontuação e espaços) nos segmentos', () => {
    const d = diffWords('Olá, mundo!', 'ola mundo')
    expect(d.expected.map((s) => s.text).join('')).toBe('Olá, mundo!')
    expect(d.typed.map((s) => s.text).join('')).toBe('ola mundo')
  })

  it('resposta em branco: tudo ausente', () => {
    const d = diffWords('um dois três', '')
    expect(d.counts).toEqual({ match: 0, accent: 0, missing: 3, extra: 0 })
    expect(d.typed).toEqual([])
  })

  it('trata hífen e apóstrofo como separadores nos dois lados', () => {
    const d = diffWords('guarda-chuva', 'guarda chuva')
    expect(d.counts).toMatchObject({ match: 2, missing: 0, extra: 0 })
  })

  it('lida com respostas longas sem travar', () => {
    const big = Array.from({ length: 700 }, (_, i) => `palavra${i % 50}`).join(' ')
    const started = Date.now()
    diffWords(big, big.split(' ').reverse().join(' '))
    expect(Date.now() - started).toBeLessThan(2000)
  })
})

describe('correção automática', () => {
  const options = [
    { id: 'a', text: 'A', correct: true },
    { id: 'b', text: 'B', correct: false },
    { id: 'c', text: 'C', correct: true },
  ]

  it('certo ou errado', () => {
    expect(gradeTrueFalse(true, true)).toBe('correct')
    expect(gradeTrueFalse(true, false)).toBe('wrong')
  })

  it('múltipla escolha exige exatamente o conjunto de corretas', () => {
    expect(gradeMultipleChoice(options, ['a', 'c'])).toBe('correct')
    expect(gradeMultipleChoice(options, ['c', 'a'])).toBe('correct')
    expect(gradeMultipleChoice(options, ['a'])).toBe('wrong')
    expect(gradeMultipleChoice(options, ['a', 'b', 'c'])).toBe('wrong')
    expect(gradeMultipleChoice(options, [])).toBe('wrong')
  })
})