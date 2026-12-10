import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CardForm } from '@/features/cards/CardForm'
import { cardFormSchema, contentFromValues, emptyFormValues, valuesFromCard } from '@/features/cards/form-schema'
import type { Card } from '@/domain/types'

const subjects = [
  { id: 's1', name: 'Citologia' },
  { id: 's2', name: 'Genética' },
]

function setup(overrides: Partial<Parameters<typeof CardForm>[0]> = {}) {
  const onSubmit = vi.fn()
  render(
    <CardForm
      subjects={subjects}
      defaultValues={emptyFormValues('true_false', 's1')}
      lockType={false}
      pending={false}
      error={null}
      allowCreateAnother
      onSubmit={onSubmit}
      {...overrides}
    />,
  )
  return { onSubmit, user: userEvent.setup() }
}

describe('CardForm', () => {
  it('cria pergunta de certo ou errado', async () => {
    const { onSubmit, user } = setup()
    await user.type(screen.getByLabelText('Enunciado'), 'A mitocôndria produz ATP.')
    await user.click(screen.getByLabelText('Errado'))
    await user.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0]).toEqual([
      { type: 'true_false', prompt: 'A mitocôndria produz ATP.', explanation: null, answer: { correct: false } },
      's1',
      'back',
    ])
  })

  it('exige enunciado e assunto', async () => {
    const { onSubmit, user } = setup({ defaultValues: emptyFormValues('true_false', '') })
    await user.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(await screen.findByText('Informe o enunciado.')).toBeInTheDocument()
    expect(screen.getByText('Escolha um assunto.')).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('múltipla escolha: exige alternativa correta, respeita 2 a 6 alternativas', async () => {
    const { onSubmit, user } = setup({ defaultValues: emptyFormValues('multiple_choice', 's1') })
    await user.type(screen.getByLabelText('Enunciado'), 'Quais são organelas?')
    await user.type(screen.getByLabelText('Texto da alternativa 1'), 'Ribossomo')
    await user.type(screen.getByLabelText('Texto da alternativa 2'), 'Parede celular')

    expect(screen.getByRole('button', { name: 'Remover alternativa 1' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(await screen.findByText('Marque pelo menos uma alternativa correta.')).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()

    for (let i = 0; i < 4; i++) await user.click(screen.getByRole('button', { name: 'Adicionar alternativa' }))
    expect(screen.getByRole('button', { name: 'Adicionar alternativa' })).toBeDisabled()
    expect(screen.getAllByLabelText(/^Texto da alternativa/)).toHaveLength(6)
    await user.click(screen.getByRole('button', { name: 'Remover alternativa 6' }))
    await user.click(screen.getByRole('button', { name: 'Remover alternativa 5' }))
    await user.click(screen.getByRole('button', { name: 'Remover alternativa 4' }))
    await user.click(screen.getByRole('button', { name: 'Remover alternativa 3' }))

    await user.click(screen.getByLabelText('Alternativa 1 é correta'))
    await user.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    const content = onSubmit.mock.calls[0]?.[0]
    expect(content).toMatchObject({ type: 'multiple_choice', prompt: 'Quais são organelas?' })
    expect(content.answer.options.map((o: { text: string; correct: boolean }) => [o.text, o.correct])).toEqual([
      ['Ribossomo', true],
      ['Parede celular', false],
    ])
  })

  it('dissertativa exige gabarito; "salvar e criar outra" usa o modo another', async () => {
    const { onSubmit, user } = setup({ defaultValues: emptyFormValues('written', 's2') })
    await user.type(screen.getByLabelText('Enunciado'), 'Defina alelo.')
    await user.click(screen.getByRole('button', { name: 'Salvar e criar outra' }))
    expect(await screen.findByText('Informe o gabarito.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Gabarito'), 'Forma alternativa de um gene.')
    await user.click(screen.getByRole('button', { name: 'Salvar e criar outra' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0]?.[2]).toBe('another')
    expect(onSubmit.mock.calls[0]?.[1]).toBe('s2')
  })

  it('na edição o tipo fica travado e o botão de criar outra não aparece', () => {
    setup({ lockType: true, allowCreateAnother: false })
    expect(screen.queryByRole('radio', { name: 'Dissertativa' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Salvar e criar outra' })).not.toBeInTheDocument()
    expect(screen.getByText('Certo ou errado')).toBeInTheDocument()
  })
})

describe('form-schema', () => {
  it('round-trip entre pergunta e formulário', () => {
    const card: Card = {
      id: 'c1',
      subjectId: 's1',
      authorId: 'u1',
      type: 'multiple_choice',
      prompt: 'P',
      explanation: 'E',
      answer: {
        options: [
          { id: 'a', text: 'x', correct: true },
          { id: 'b', text: 'y', correct: false },
        ],
      },
    }
    const values = valuesFromCard(card)
    expect(cardFormSchema.safeParse(values).success).toBe(true)
    expect(contentFromValues(values)).toEqual({ type: 'multiple_choice', prompt: 'P', explanation: 'E', answer: card.answer })
  })
})
