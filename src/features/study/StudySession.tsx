import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { createSession, currentCard, isFinished, recordAnswer, summarize, type Rng } from '@/domain/session'
import { CARD_TYPE_LABELS, type Card } from '@/domain/types'
import { MultipleChoiceQuestion } from '@/features/study/MultipleChoiceQuestion'
import { TrueFalseQuestion } from '@/features/study/TrueFalseQuestion'
import type { AnswerInput } from '@/features/study/answer-types'
import { WrittenQuestion } from '@/features/study/WrittenQuestion'

type Props = {
  cards: Card[]
  subjectNames: Map<string, string>
  exitTo: string
  onRestart: () => void
  rng?: Rng
}

export function StudySession({ cards, subjectNames, exitTo, onRestart, rng }: Props) {
  const [session, setSession] = useState(() => createSession(cards, rng))
  const card = currentCard(session)

  if (isFinished(session) || !card) {
    const s = summarize(session.answers)
    return (
      <section className="reveal grid gap-4 pt-4" aria-labelledby="done-title">
        <h1 id="done-title" className="text-2xl font-semibold">
          Sessão concluída
        </h1>
        <dl className="grid grid-cols-3 gap-2 text-center">
          {(
            [
              ['Acertos', s.correct],
              ['Parciais', s.partial],
              ['Erros', s.wrong],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="rounded-xl border bg-card p-4">
              <dd className="text-3xl font-semibold">{value}</dd>
              <dt className="text-sm text-muted-foreground">{label}</dt>
            </div>
          ))}
        </dl>
        <div className="grid gap-2 sm:grid-cols-2">
          <Button size="lg" onClick={onRestart}>
            Estudar de novo
          </Button>
          <Button size="lg" variant="outline" asChild>
            <Link to={exitTo}>Voltar à pasta</Link>
          </Button>
        </div>
      </section>
    )
  }

  function handleDone(answer: AnswerInput) {
    setSession((s) => recordAnswer(s, answer))
  }

  const position = session.index + 1
  const total = session.queue.length

  return (
    <section className="grid gap-5 pt-2" aria-label="Sessão de estudo">
      <div className="grid gap-2">
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Pergunta {position} de {total}
          </span>
          <Link to={exitTo} className="underline-offset-4 hover:underline">
            Sair
          </Link>
        </div>
        <div
          role="progressbar"
          aria-label="Progresso da sessão"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={session.index}
          className="h-2 overflow-hidden rounded-full bg-muted"
        >
          <div className="h-full bg-primary transition-[width]" style={{ width: `${(session.index / total) * 100}%` }} />
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        {CARD_TYPE_LABELS[card.type]} · {subjectNames.get(card.subjectId) ?? 'Sem assunto'}
      </p>

      {/* key: reinicia o estado interno da pergunta a cada card */}
      <div key={`${session.index}-${card.id}`} className="rounded-2xl border bg-card p-5 shadow-sm">
        {card.type === 'true_false' ? <TrueFalseQuestion card={card} onDone={handleDone} /> : null}
        {card.type === 'multiple_choice' ? <MultipleChoiceQuestion card={card} onDone={handleDone} /> : null}
        {card.type === 'written' ? <WrittenQuestion card={card} onDone={handleDone} /> : null}
      </div>
    </section>
  )
}