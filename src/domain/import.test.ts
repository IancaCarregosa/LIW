import { parseImport, stripCodeFence, toImportPayload, type ImportContext } from '@/domain/import'

const ctx = (over: Partial<ImportContext> = {}): ImportContext => ({
  subjects: [{ id: 's1', name: 'Citologia' }],
  canCreateSubjects: true,
  existingPrompts: [],
  ...over,
})

const file = (cards: unknown[], version: unknown = 1) => JSON.stringify({ version, cards })

const tf = (over: Record<string, unknown> = {}) => ({
  subject: 'Citologia',
  type: 'true_false',
  prompt: 'A mitocôndria produz ATP.',
  correct: true,
  ...over,
})

describe('parseImport: erros do arquivo', () => {
  it('rejeita JSON inválido', () => {
    const r = parseImport('{oops', ctx())
    expect(r).toMatchObject({ ok: false })
  })

  it('rejeita versão errada, ausência de cards e lista vazia', () => {
    expect(parseImport(file([tf()], 2), ctx())).toMatchObject({ ok: false })
    expect(parseImport(JSON.stringify({ version: 1 }), ctx())).toMatchObject({ ok: false })
    expect(parseImport(file([]), ctx())).toMatchObject({ ok: false })
    expect(parseImport('[]', ctx())).toMatchObject({ ok: false })
  })

  it('rejeita mais de 100 perguntas', () => {
    const r = parseImport(file(Array.from({ length: 101 }, () => tf())), ctx())
    expect(r).toMatchObject({ ok: false })
    expect(r.ok === false && r.fatal).toContain('100')
  })

  it('rejeita arquivo acima de 1 MB', () => {
    const r = parseImport(file([tf({ prompt: 'x'.repeat(1_100_000) })]), ctx())
    expect(r).toMatchObject({ ok: false })
  })

  it('aceita JSON dentro de cerca de markdown', () => {
    expect(stripCodeFence('```json\n{"a":1}\n```')).toBe('{"a":1}')
    const r = parseImport('```json\n' + file([tf()]) + '\n```', ctx())
    expect(r).toMatchObject({ ok: true })
  })
})

describe('parseImport: itens', () => {
  it('importa os três tipos e casa o assunto sem diferenciar maiúsculas/espaços', () => {
    const r = parseImport(
      file([
        tf({ subject: '  CITOLOGIA ' }),
        {
          subject: 'Citologia',
          type: 'multiple_choice',
          prompt: 'Quais são organelas?',
          options: [
            { text: 'Ribossomo', correct: true },
            { text: 'Parede celular', correct: false },
          ],
        },
        { subject: 'Genética', type: 'written', prompt: 'Defina alelo.', answer: 'Forma alternativa de um gene.' },
      ]),
      ctx(),
    )
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.errors).toEqual([])
    expect(r.items).toHaveLength(3)
    expect(r.items[0]).toMatchObject({ subject: 'Citologia', subjectIsNew: false })
    expect(r.items[2]).toMatchObject({ subject: 'Genética', subjectIsNew: true })
    expect(r.newSubjects).toEqual(['Genética'])
  })

  it('reporta erros por item, com número e motivo', () => {
    const r = parseImport(
      file([
        tf(),
        tf({ prompt: '   ' }),
        { subject: 'Citologia', type: 'multiple_choice', prompt: 'P', options: [{ text: 'a', correct: true }] },
        {
          subject: 'Citologia',
          type: 'multiple_choice',
          prompt: 'P',
          options: [
            { text: 'a', correct: false },
            { text: 'b', correct: false },
          ],
        },
        tf({ type: 'outro' }),
        tf({ correct: 'sim' }),
        'texto solto',
      ]),
      ctx(),
    )
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.items).toHaveLength(1)
    expect(r.errors.map((e) => e.index)).toEqual([2, 3, 4, 5, 6, 7])
    expect(r.errors.every((e) => e.message.length > 0)).toBe(true)
  })

  it('limita alternativas a 6', () => {
    const options = Array.from({ length: 7 }, (_, i) => ({ text: `o${i}`, correct: i === 0 }))
    const r = parseImport(file([{ subject: 'Citologia', type: 'multiple_choice', prompt: 'P', options }]), ctx())
    expect(r.ok && r.errors).toHaveLength(1)
  })

  it('convidado não cria assunto: item vira erro', () => {
    const r = parseImport(file([tf({ subject: 'Novo' }), tf()]), ctx({ canCreateSubjects: false }))
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.items).toHaveLength(1)
    expect(r.errors[0]).toMatchObject({ index: 1 })
    expect(r.errors[0]?.message).toContain('Novo')
  })

  it('marca duplicatas (existentes e dentro do arquivo), ignorando caixa e pontuação', () => {
    const r = parseImport(
      file([
        tf({ prompt: 'a mitocôndria produz ATP' }),
        tf({ prompt: 'Outra pergunta?' }),
        tf({ prompt: 'OUTRA pergunta' }),
        tf({ subject: 'Genética', prompt: 'A mitocôndria produz ATP.' }),
      ]),
      ctx({ existingPrompts: [{ subjectId: 's1', prompt: 'A mitocôndria produz ATP.' }] }),
    )
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.items.map((i) => i.isDuplicate)).toEqual([true, false, true, false])
  })

  it('não confia no conteúdo: mantém HTML como texto', () => {
    const r = parseImport(file([tf({ prompt: '<img src=x onerror=alert(1)>' })]), ctx())
    expect(r.ok && r.items[0]?.content.prompt).toBe('<img src=x onerror=alert(1)>')
  })
})

describe('toImportPayload', () => {
  it('gera o formato da RPC', () => {
    const r = parseImport(file([tf({ explanation: ' dica ' })]), ctx())
    if (!r.ok) throw new Error('esperado ok')
    expect(toImportPayload(r.items)).toEqual([
      { subject: 'Citologia', type: 'true_false', prompt: 'A mitocôndria produz ATP.', explanation: 'dica', correct: true },
    ])
  })
})
