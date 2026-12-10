import { parseCardContent } from '@/domain/card'
import { canCreateCards, canEditCard, canImportCards, canManageFolder, canManageSubjects } from '@/domain/permissions'
import { normalizeName, normalizePrompt } from '@/domain/normalize'

describe('cardContentSchema', () => {
  it('valida certo/errado e normaliza espaços e explicação vazia', () => {
    const c = parseCardContent({ type: 'true_false', prompt: '  P  ', explanation: '   ', answer: { correct: false } })
    expect(c).toMatchObject({ prompt: 'P', explanation: null })
  })

  it('exige 2 a 6 alternativas e ao menos uma correta', () => {
    const opt = (i: number, correct = false) => ({ id: String(i), text: `o${i}`, correct })
    const base = { type: 'multiple_choice', prompt: 'P', explanation: null }
    expect(() => parseCardContent({ ...base, answer: { options: [opt(1, true)] } })).toThrow()
    expect(() => parseCardContent({ ...base, answer: { options: [opt(1), opt(2)] } })).toThrow()
    expect(() => parseCardContent({ ...base, answer: { options: [1, 2, 3, 4, 5, 6, 7].map((i) => opt(i, i === 1)) } })).toThrow()
    expect(parseCardContent({ ...base, answer: { options: [opt(1, true), opt(2, true)] } }).type).toBe('multiple_choice')
  })

  it('exige gabarito na dissertativa', () => {
    expect(() => parseCardContent({ type: 'written', prompt: 'P', explanation: null, answer: { text: ' ' } })).toThrow()
  })
})

describe('permissões (seção 4.8)', () => {
  const owner = { isOwner: true, canCreate: true }
  const creator = { isOwner: false, canCreate: true }
  const reader = { isOwner: false, canCreate: false }

  it('dono pode tudo', () => {
    expect(canManageFolder(owner) && canManageSubjects(owner) && canCreateCards(owner) && canImportCards(owner)).toBe(true)
    expect(canEditCard(owner, 'outro', 'eu')).toBe(true)
  })
  it('convidado com criação: cria/importa e edita só o que é seu', () => {
    expect(canCreateCards(creator) && canImportCards(creator)).toBe(true)
    expect(canManageFolder(creator) || canManageSubjects(creator)).toBe(false)
    expect(canEditCard(creator, 'eu', 'eu')).toBe(true)
    expect(canEditCard(creator, 'outro', 'eu')).toBe(false)
    expect(canEditCard(creator, null, 'eu')).toBe(false)
  })
  it('convidado sem criação só estuda', () => {
    expect(canCreateCards(reader) || canImportCards(reader) || canEditCard(reader, 'eu', 'eu')).toBe(false)
  })
})

describe('normalização', () => {
  it('assunto: caixa e espaços', () => {
    expect(normalizeName('  Genética   Básica ')).toBe('genética básica')
  })
  it('enunciado: caixa, pontuação e espaços; acentos são mantidos', () => {
    expect(normalizePrompt('  O que é   um ALELO?! ')).toBe('o que é um alelo')
    expect(normalizePrompt('Genética')).not.toBe(normalizePrompt('Genetica'))
  })
})
