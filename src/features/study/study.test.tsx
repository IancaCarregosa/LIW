import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import type { Card } from '@/domain/types'
import { MultipleChoiceQuestion } from '@/features/study/MultipleChoiceQuestion'
import { StudySession } from '@/features/study/StudySession'
import { TrueFalseQuestion } from '@/features/study/TrueFalseQuestion'
import { WrittenQuestion } from '@/features/study/WrittenQuestion'

const base = { subjectId: 's1', authorId: null }
const tf: Card = { ...base, id: 'tf', type: 'true_false', prompt: 'A mitocôndria produz ATP.', explanation: 'Respiração celular.', answer: { correct: true } }
const tf2: Card = { ...base, subjectId: 's2', id: 'tf2', type: 'true_false', prompt: 'O núcleo produz ATP.', explanation: null, answer: { correct: false } }
const mc: Card = {
  ...base,
  id: 'mc',
  type: 'multiple_choice',
  prompt: 'Quais são organelas?',
  explanation: null,
  answer: {
    options: [
      { id: 'a', text: 'Ribossomo', correct: true },
      { id: 'b', text: 'Parede celular', correct: false },
      { id: 'c', text: 'Núcleo', correct: true },
    ],
  },
}
const written: Card = { ...base, id: 'w', type: 'written', prompt: 'Defina alelo.', explanation: null, answer: { text: 'Cada forma alternativa de um gene.' } }

describe('TrueFalseQuestion', () => {
  it('corrige na hora, mostra explicação e avisa o resultado', async () => {
    const onAnswered = vi.fn()
    const user = userEvent.setup()
    render(<TrueFalseQuestion card={tf as Extract<Card, { type: 'true_false' }>} onAnswered={onAnswered} />)
    await user.click(screen.getByRole('button', { name: /Errado/ }))
    expect(screen.getByRole('status')).toHaveTextContent('Você errou')
    expect(screen.getByText('Respiração celular.')).toBeInTheDocument()
    expect(onAnswered).toHaveBeenCalledWith({ result: 'wrong', typedAnswer: null })
  })
})

describe('MultipleChoiceQuestion', () => {
  const props = { card: mc as Extract<Card, { type: 'multiple_choice' }> }

  it('só confirma com alguma alternativa marcada e exige o conjunto exato', async () => {
    const onAnswered = vi.fn()
    const user = userEvent.setup()
    render(<MultipleChoiceQuestion {...props} onAnswered={onAnswered} />)
    expect(screen.getByRole('button', { name: 'Confirmar' })).toBeDisabled()
    await user.click(screen.getByRole('checkbox', { name: /Ribossomo/ }))
    await user.click(screen.getByRole('button', { name: 'Confirmar' }))
    expect(screen.getByRole('status')).toHaveTextContent('Você errou')
    expect(screen.getByText('Correta (não marcada)')).toBeInTheDocument()
    expect(onAnswered).toHaveBeenCalledWith({ result: 'wrong', typedAnswer: null })
  })

  it('acerta ao marcar exatamente as corretas', async () => {
    const onAnswered = vi.fn()
    const user = userEvent.setup()
    render(<MultipleChoiceQuestion {...props} onAnswered={onAnswered} />)
    await user.click(screen.getByRole('checkbox', { name: /Ribossomo/ }))
    await user.click(screen.getByRole('checkbox', { name: /Núcleo/ }))
    await user.click(screen.getByRole('button', { name: 'Confirmar' }))
    expect(screen.getByRole('status')).toHaveTextContent('Você acertou')
    expect(onAnswered).toHaveBeenCalledWith({ result: 'correct', typedAnswer: null })
  })
})

describe('WrittenQuestion', () => {
  const props = { card: written as Extract<Card, { type: 'written' }> }

  it('mostra gabarito ao lado da resposta e o usuário decide (e pode mudar de ideia)', async () => {
    const onAnswered = vi.fn()
    const user = userEvent.setup()
    render(<WrittenQuestion {...props} onAnswered={onAnswered} />)
    await user.type(screen.getByLabelText('Sua resposta'), 'forma alternativa de um gene extra')
    await user.click(screen.getByRole('button', { name: 'Confirmar' }))

    const mine = screen.getByRole('region', { name: 'Sua resposta' })
    const key = screen.getByRole('region', { name: 'Gabarito' })
    expect(within(key).getByText('Cada')).toBeInTheDocument()
    expect(within(key).getByText(/ausente na sua resposta/)).toBeInTheDocument()
    expect(within(mine).getByText(/excedente/)).toBeInTheDocument()

    // o destaque não decide: nada foi entregue até o usuário escolher
    expect(onAnswered).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Parcialmente' }))
    await user.click(screen.getByRole('button', { name: 'Acertei' }))
    expect(onAnswered).toHaveBeenNthCalledWith(1, { result: 'partial', typedAnswer: 'forma alternativa de um gene extra' })
    expect(onAnswered).toHaveBeenNthCalledWith(2, { result: 'correct', typedAnswer: 'forma alternativa de um gene extra' })
  })

  it('aceita resposta em branco', async () => {
    const onAnswered = vi.fn()
    const user = userEvent.setup()
    render(<WrittenQuestion {...props} onAnswered={onAnswered} />)
    await user.click(screen.getByRole('button', { name: 'Confirmar' }))
    expect(screen.getByText('(em branco)')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Errei' }))
    expect(onAnswered).toHaveBeenCalledWith({ result: 'wrong', typedAnswer: '' })
  })
})

describe('StudySession', () => {
  const names = new Map([
    ['s1', 'Citologia'],
    ['s2', 'Genética'],
  ])

  function setup(cards: Card[], mode: 'review' | 'free', onRecord = vi.fn().mockResolvedValue(undefined)) {
    let clock = 1_000_000
    render(
      <MemoryRouter>
        <StudySession
          cards={cards}
          mode={mode}
          folderId="f1"
          subjectNames={names}
          exitTo="/pastas/f1"
          onRestart={() => {}}
          onRecord={onRecord}
          rng={() => 0.999}
          now={() => clock}
        />
      </MemoryRouter>,
    )
    return { onRecord, user: userEvent.setup(), advanceClock: (ms: number) => (clock += ms) }
  }

  it('Revisão: depois de responder, escolhe o prazo; grava e avança; resumo ao final', async () => {
    const { onRecord, user } = setup([tf, tf2], 'review')
    expect(screen.getByText(/Revisão · Certo ou errado · Citologia/)).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Quando rever esta pergunta?' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^Certo/ }))
    await user.click(screen.getByRole('button', { name: /Longo prazo/ }))
    await waitFor(() => expect(onRecord).toHaveBeenCalledTimes(1))
    expect(onRecord.mock.calls[0]?.[0]).toMatchObject({
      cardId: 'tf',
      result: 'correct',
      typedAnswer: null,
      schedule: 'long',
      answeredAt: 1_000_000,
    })
    expect(typeof onRecord.mock.calls[0]?.[0].reviewId).toBe('string')

    // segunda pergunta (errada, "Não revisar"); o longo prazo da primeira volta ao fim
    expect(await screen.findByText(/Genética/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^Certo/ }))
    expect(screen.getByText('Assunto a revisar:')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Não revisar/ }))
    expect(onRecord.mock.calls[1]?.[0]).toMatchObject({ cardId: 'tf2', result: 'wrong', schedule: 'none' })

    // a primeira volta (longo prazo)
    expect(await screen.findByText(/Citologia/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^Certo/ }))
    await user.click(screen.getByRole('button', { name: /Não revisar/ }))

    expect(await screen.findByRole('heading', { name: 'Sessão concluída' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Assuntos a revisar' })).toBeInTheDocument()
    const link = screen.getByRole('link', { name: 'Estudar' })
    expect(link).toHaveAttribute('href', '/pastas/f1/estudar?assunto=s2&modo=revisao')
    expect(screen.getByText('Genética')).toBeInTheDocument()
  })

  it('curto prazo: a sessão espera; "Rever agora" traz a pergunta de volta', async () => {
    const { onRecord, user } = setup([tf], 'review')
    await user.click(screen.getByRole('button', { name: /Errado/ }))
    await user.click(screen.getByRole('button', { name: /Curto prazo/ }))
    expect(onRecord.mock.calls[0]?.[0]).toMatchObject({ schedule: 'short' })

    expect(await screen.findByRole('heading', { name: 'Próxima revisão em 3:00' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Rever agora' }))
    expect(screen.getByText('A mitocôndria produz ATP.')).toBeInTheDocument()
  })

  it('curto prazo: "Encerrar sessão" mostra o resumo', async () => {
    const { user } = setup([tf], 'review')
    await user.click(screen.getByRole('button', { name: /Errado/ }))
    await user.click(screen.getByRole('button', { name: /Curto prazo/ }))
    await user.click(await screen.findByRole('button', { name: 'Encerrar sessão' }))
    expect(screen.getByRole('heading', { name: 'Sessão concluída' })).toBeInTheDocument()
  })

  it('falha ao salvar: mostra erro e NÃO avança; novo clique reenvia com o mesmo id', async () => {
    const onRecord = vi.fn().mockRejectedValueOnce(new Error('Sem conexão.')).mockResolvedValue(undefined)
    const { user } = setup([tf, tf2], 'review', onRecord)
    await user.click(screen.getByRole('button', { name: /^Certo/ }))
    await user.click(screen.getByRole('button', { name: /Longo prazo/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem conexão.')
    expect(screen.getByText('A mitocôndria produz ATP.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Longo prazo/ }))
    await waitFor(() => expect(onRecord).toHaveBeenCalledTimes(2))
    expect(onRecord.mock.calls[1]?.[0].reviewId).toBe(onRecord.mock.calls[0]?.[0].reviewId)
    expect(await screen.findByText(/Genética/)).toBeInTheDocument()
  })

  it('Livre: sem agendamento e sem gravar; usa "Próxima"', async () => {
    const { onRecord, user } = setup([tf, tf2], 'free')
    expect(screen.getByText(/Estudo livre/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^Certo/ }))
    expect(screen.queryByRole('group', { name: 'Quando rever esta pergunta?' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Próxima' }))
    await user.click(screen.getByRole('button', { name: /Errado/ }))
    await user.click(screen.getByRole('button', { name: 'Próxima' }))
    expect(screen.getByRole('heading', { name: 'Sessão concluída' })).toBeInTheDocument()
    expect(onRecord).not.toHaveBeenCalled()
  })
})