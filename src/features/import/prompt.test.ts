import { buildImportPrompt } from '@/features/import/prompt'

describe('buildImportPrompt', () => {
  it('dono: cita os assuntos existentes e permite criar novos', () => {
    const p = buildImportPrompt({ subjectNames: ['Citologia', 'Genética'], canCreateSubjects: true })
    expect(p).toContain('"Citologia", "Genética"')
    expect(p).toContain('crie um nome curto')
    expect(p).toContain('"version": 1')
    expect(p).toContain('No máximo 100 perguntas')
  })

  it('convidado: restringe aos assuntos existentes', () => {
    const p = buildImportPrompt({ subjectNames: ['Citologia'], canCreateSubjects: false })
    expect(p).toContain('EXATAMENTE um destes assuntos')
    expect(p).toContain('"Citologia"')
  })
})
