import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import type { Card } from '@/domain/types'
import { MultipleChoiceQuestion } from '@/features/study/MultipleChoiceQuestion'
import { StudySession } from '@/features/study/StudySession'
import { TrueFalseQuestion } from '@/features/study/TrueFalseQuestion'
import { WrittenQuestion } from '@/features/study/WrittenQuestion'

const base = { subjectId: 's1', authorId: null }
const tf: Card = { ...base, id: 'tf', type: 'true_false', prompt: 'A mitocôndria produz ATP.', explanation: 'Respiração celular.', answer: { correct: true } }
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
  it('corrige na hora, mostra explicação e entrega o resultado em "Próxima"', async () => {
    const onDone = vi.fn()
    const user = userEvent.setup()
    render(<TrueFalseQuestion card={tf as Extract<Card, { type: 'true_false' }>} onDone={onDone} />)
    await user.click(screen.getByRole('button', { name: /Errado/ }))
    expect(screen.getByRole('status')).toHaveTextContent('Você errou')
    expect(screen.getByText('Respiração celular.')).toBeInTheDocument()
    expect(onDone).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Próxima' }))
    expect(onDone).toHaveBeenCalledWith({ result: 'wrong', typedAnswer: null })
  })
})

describe('MultipleChoiceQuestion', () => {
  const props = { card: mc as Extract<Card, { type: 'multiple_choice' }> }

  it('só confirma com alguma alternativa marcada e exige o conjunto exato', async () => {
    const onDone = vi.fn()
    const user = userEvent.setup()
    render(<MultipleChoiceQuestion {...props} onDone={onDone} />)
    expect(screen.getByRole('button', { name: 'Confirmar' })).toBeDisabled()
    await user.click(screen.getByRole('checkbox', { name: /Ribossomo/ }))
    await user.click(screen.getByRole('button', { name: 'Confirmar' }))
    expect(screen.getByRole('status')).toHaveTextContent('Você errou')
    expect(screen.getByText('Correta (não marcada)')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Próxima' }))
    expect(onDone).toHaveBeenCalledWith({ result: 'wrong', typedAnswer: null })
  })

  it('acerta ao marcar exatamente as corretas', async () => {
    const onDone = vi.fn()
    const user = userEvent.setup()
    render(<MultipleChoiceQuestion {...props} onDone={onDone} />)
    await user.click(screen.getByRole('checkbox', { name: /Ribossomo/ }))
    await user.click(screen.getByRole('checkbox', { name: /Núcleo/ }))
    await user.click(screen.getByRole('button', { name: 'Confirmar' }))
    expect(screen.getByRole('status')).toHaveTextContent('Você acertou')
    await user.click(screen.getByRole('button', { name: 'Próxima' }))
    expect(onDone).toHaveBeenCalledWith({ result: 'correct', typedAnswer: null })
  })
})

describe('WrittenQuestion', () => {
  const props = { card: written as Extract<Card, { type: 'written' }> }

  it('mostra gabarito ao lado da resposta e o usuário decide o resultado', async () => {
    const onDone = vi.fn()
    const user = userEvent.setup()
    render(<WrittenQuestion {...props} onDone={onDone} />)
    await user.type(screen.getByLabelText('Sua resposta'), 'forma alternativa de um gene extra')
    await user.click(screen.getByRole('button', { name: 'Confirmar' }))

    const mine = screen.getByRole('region', { name: 'Sua resposta' })
    const key = screen.getByRole('region', { name: 'Gabarito' })
    expect(within(key).getByText('Cada')).toBeInTheDocument()
    expect(within(key).getByText(/ausente na sua resposta/)).toBeInTheDocument()
    expect(within(mine).getByText(/excedente/)).toBeInTheDocument()

    // o destaque não decide: nada foi entregue até o usuário escolher
    expect(onDone).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Parcialmente' }))
    expect(onDone).toHaveBeenCalledWith({ result: 'partial', typedAnswer: 'forma alternativa de um gene extra' })
  })

  it('aceita resposta em branco', async () => {
    const onDone = vi.fn()
    const user = userEvent.setup()
    render(<WrittenQuestion {...props} onDone={onDone} />)
    await user.click(screen.getByRole('button', { name: 'Confirmar' }))
    expect(screen.getByText('(em branco)')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Errei' }))
    expect(onDone).toHaveBeenCalledWith({ result: 'wrong', typedAnswer: '' })
  })
})

describe('StudySession', () => {
  it('percorre as perguntas, mostra progresso e o resumo final', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <StudySession
          cards={[tf, written]}
          subjectNames={new Map([['s1', 'Citologia']])}
          exitTo="/pastas/f1"
          onRestart={() => {}}
          rng={() => 0.999}
        />
      </MemoryRouter>,
    )
    expect(screen.getByText('Pergunta 1 de 2')).toBeInTheDocument()
    expect(screen.getByText(/Certo ou errado · Citologia/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^Certo/ }))
    await user.click(screen.getByRole('button', { name: 'Próxima' }))

    expect(screen.getByText('Pergunta 2 de 2')).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1')
    await user.click(screen.getByRole('button', { name: 'Confirmar' }))
    await user.click(screen.getByRole('button', { name: 'Errei' }))

    expect(screen.getByRole('heading', { name: 'Sessão concluída' })).toBeInTheDocument()
    expect(screen.getByText('Acertos').previousSibling).toHaveTextContent('1')
    expect(screen.getByText('Erros').previousSibling).toHaveTextContent('1')
    expect(screen.getByRole('link', { name: 'Voltar à pasta' })).toHaveAttribute('href', '/pastas/f1')
  })
})