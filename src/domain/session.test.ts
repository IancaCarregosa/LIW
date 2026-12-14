import { dueAtFor, countReviewByFolder, selectReviewCards, SHORT_TERM_MS, type Progress } from '@/domain/scheduler'
import { advance, answer, createSession, endSession, nextDueAt, shuffle, skipWait, status, summarize } from '@/domain/session'
import { errorRate, subjectStats } from '@/domain/stats'
import type { Card } from '@/domain/types'

const card = (id: string, subjectId = 's1'): Card => ({
  id,
  subjectId,
  authorId: null,
  type: 'true_false',
  prompt: id,
  explanation: null,
  answer: { correct: true },
})
const NOW = 1_000_000
const identity = () => 0.999
const reply = (schedule: 'short' | 'long' | 'none' | null, result: 'correct' | 'partial' | 'wrong' = 'correct') => ({
  result,
  typedAnswer: null,
  schedule,
})

describe('shuffle', () => {
  it('preserva os itens e usa o rng injetado', () => {
    const items = [1, 2, 3, 4, 5]
    expect(shuffle(items, identity)).toEqual(items)
    expect([...shuffle(items, () => 0)].sort()).toEqual(items)
    expect(items).toEqual([1, 2, 3, 4, 5])
  })
})

describe('sessão em modo Revisão', () => {
  it('percorre a fila e termina quando acaba', () => {
    let s = createSession([card('a'), card('b')], 'review', identity, NOW)
    expect(s.current?.id).toBe('a')
    expect(status(s)).toBe('active')
    s = answer(s, reply('none'), NOW)
    expect(s.current?.id).toBe('b')
    s = answer(s, reply('none', 'wrong'), NOW)
    expect(status(s)).toBe('finished')
    expect(s.answers.map((a) => [a.cardId, a.result])).toEqual([
      ['a', 'correct'],
      ['b', 'wrong'],
    ])
  })

  it('longo prazo: o card volta ao fim da fila', () => {
    let s = createSession([card('a'), card('b'), card('c')], 'review', identity, NOW)
    s = answer(s, reply('long', 'wrong'), NOW)
    expect(s.current?.id).toBe('b')
    s = answer(s, reply('none'), NOW)
    s = answer(s, reply('none'), NOW)
    expect(s.current?.id).toBe('a')
    s = answer(s, reply('none'), NOW)
    expect(status(s)).toBe('finished')
    expect(s.answers).toHaveLength(4)
  })

  it('longo prazo com um único card: reaparece em seguida', () => {
    let s = createSession([card('a')], 'review', identity, NOW)
    s = answer(s, reply('long'), NOW)
    expect(s.current?.id).toBe('a')
  })

  it('curto prazo: só reaparece após 3 min; antes disso a sessão espera', () => {
    let s = createSession([card('a')], 'review', identity, NOW)
    s = answer(s, reply('short', 'wrong'), NOW)
    expect(status(s)).toBe('waiting')
    expect(nextDueAt(s)).toBe(NOW + SHORT_TERM_MS)
    expect(advance(s, NOW + SHORT_TERM_MS - 1).current).toBeNull()
    const back = advance(s, NOW + SHORT_TERM_MS)
    expect(back.current?.id).toBe('a')
    expect(status(back)).toBe('active')
  })

  it('curto prazo vencido tem prioridade sobre a fila; senão a fila segue', () => {
    let s = createSession([card('a'), card('b'), card('c')], 'review', identity, NOW)
    s = answer(s, reply('short'), NOW) // a vai para aprendizado; b é a atual
    expect(s.current?.id).toBe('b')
    s = answer(s, reply('none'), NOW + 1000) // a ainda não venceu
    expect(s.current?.id).toBe('c')
    s = answer(s, reply('none'), NOW + SHORT_TERM_MS + 5) // venceu: a volta antes de acabar
    expect(s.current?.id).toBe('a')
  })

  it('"rever agora" pula a espera, e encerrar finaliza com pendências', () => {
    let s = createSession([card('a')], 'review', identity, NOW)
    s = answer(s, reply('short'), NOW)
    expect(skipWait(s).current?.id).toBe('a')
    const ended = endSession(s)
    expect(status(ended)).toBe('finished')
    expect(advance(ended, NOW + SHORT_TERM_MS * 2).current).toBeNull()
  })

  it('"não revisar" tira o card da fila', () => {
    let s = createSession([card('a'), card('b')], 'review', identity, NOW)
    s = answer(s, reply('none'), NOW)
    s = answer(s, reply('none'), NOW)
    expect(s.pending).toHaveLength(0)
    expect(s.learning).toHaveLength(0)
  })
})

describe('sessão em modo Livre', () => {
  it('não reagenda: cada card aparece uma vez', () => {
    let s = createSession([card('a'), card('b')], 'free', identity, NOW)
    s = answer(s, reply(null, 'wrong'), NOW)
    s = answer(s, reply(null, 'wrong'), NOW)
    expect(status(s)).toBe('finished')
    expect(s.answers).toHaveLength(2)
  })
})

describe('resumo e estatísticas', () => {
  it('conta por resultado', () => {
    const s = summarize([
      { cardId: '1', subjectId: 's', result: 'correct', typedAnswer: null },
      { cardId: '2', subjectId: 's', result: 'partial', typedAnswer: 'x' },
      { cardId: '3', subjectId: 's', result: 'wrong', typedAnswer: null },
      { cardId: '4', subjectId: 's', result: 'wrong', typedAnswer: null },
    ])
    expect(s).toEqual({ correct: 1, partial: 1, wrong: 2, total: 4 })
  })

  it('taxa = (erros + 0,5 × parciais) / respostas, ordenada do pior para o melhor', () => {
    expect(errorRate({ partial: 2, wrong: 1 }, 4)).toBe(0.5)
    expect(errorRate({ partial: 0, wrong: 0 }, 0)).toBe(0)
    const a = (subjectId: string, result: 'correct' | 'partial' | 'wrong') => ({ cardId: 'c', subjectId, result, typedAnswer: null })
    const stats = subjectStats([
      a('bom', 'correct'),
      a('bom', 'correct'),
      a('meio', 'partial'),
      a('meio', 'correct'),
      a('ruim', 'wrong'),
      a('ruim', 'partial'),
    ])
    expect(stats.map((s) => s.subjectId)).toEqual(['ruim', 'meio', 'bom'])
    expect(stats[0]).toMatchObject({ total: 2, wrong: 1, partial: 1, errorRate: 0.75 })
    expect(stats[1]?.errorRate).toBe(0.25)
    expect(stats[2]?.errorRate).toBe(0)
  })
})

describe('scheduler', () => {
  const progress = (cardId: string, dueAt: number, suspended = false): Progress => ({ cardId, dueAt, suspended })

  it('dueAtFor', () => {
    expect(dueAtFor('short', NOW)).toBe(NOW + SHORT_TERM_MS)
    expect(dueAtFor('long', NOW)).toBe(NOW)
    expect(dueAtFor('none', NOW)).toBe(NOW)
  })

  it('Revisão = novos + vencidos, sem suspensos', () => {
    const cards = [card('novo'), card('vencido'), card('futuro'), card('suspenso')]
    const picked = selectReviewCards(
      cards,
      [progress('vencido', NOW - 1), progress('futuro', NOW + 1), progress('suspenso', NOW - 1000, true)],
      NOW,
    )
    expect(picked.map((c) => c.id)).toEqual(['novo', 'vencido'])
  })

  it('conta revisões por pasta', () => {
    const counts = countReviewByFolder(
      [
        { cardId: 'a', folderId: 'f1' },
        { cardId: 'b', folderId: 'f1' },
        { cardId: 'c', folderId: 'f2' },
      ],
      [progress('a', NOW + 100), progress('c', NOW)],
      NOW,
    )
    expect(counts.get('f1')).toBe(1)
    expect(counts.get('f2')).toBe(1)
  })
})