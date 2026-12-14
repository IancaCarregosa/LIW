import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import type { RecordReviewInput } from '@/data/repositories/reviews'
import type { Schedule } from '@/domain/scheduler'
import {
  advance,
  answer,
  createSession,
  endSession,
  nextDueAt,
  skipWait,
  status,
  type Rng,
  type SessionMode,
} from '@/domain/session'
import { CARD_TYPE_LABELS, type Card } from '@/domain/types'
import type { AnswerInput } from '@/features/study/answer-types'
import { MultipleChoiceQuestion } from '@/features/study/MultipleChoiceQuestion'
import { ScheduleChoice } from '@/features/study/ScheduleChoice'
import { SessionSummary } from '@/features/study/SessionSummary'
import { TrueFalseQuestion } from '@/features/study/TrueFalseQuestion'
import { WrittenQuestion } from '@/features/study/WrittenQuestion'

type Props = {
  cards: Card[]
  mode: SessionMode
  folderId: string
  subjectNames: Map<string, string>
  exitTo: string
  onRestart: () => void
  /** Grava a resposta e o agendamento (só no modo Revisão). */
  onRecord: (input: RecordReviewInput) => Promise<void>
  rng?: Rng
  now?: () => number
}

type PendingAnswer = { answer: AnswerInput; reviewId: string; answeredAt: number }

function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

export function StudySession({ cards, mode, folderId, subjectNames, exitTo, onRestart, onRecord, rng, now = Date.now }: Props) {
  const [session, setSession] = useState(() => createSession(cards, mode, rng, now()))
  const [pending, setPending] = useState<PendingAnswer | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [clock, setClock] = useState(now)
  const current = status(session)

  // Na espera de um card de curto prazo, confere o relógio a cada segundo.
  useEffect(() => {
    if (current !== 'waiting') return
    const id = setInterval(() => {
      const t = now()
      setClock(t)
      setSession((s) => advance(s, t))
    }, 1000)
    return () => clearInterval(id)
  }, [current, now])

  if (current === 'finished') {
    return (
      <SessionSummary
        answers={session.answers}
        mode={mode}
        folderId={folderId}
        exitTo={exitTo}
        subjectNames={subjectNames}
        onRestart={onRestart}
      />
    )
  }

  if (current === 'waiting') {
    const due = nextDueAt(session) ?? clock
    return (
      <section className="reveal grid gap-4 pt-4 text-center" aria-labelledby="wait-title">
        <h1 id="wait-title" className="text-2xl font-semibold">
          Próxima revisão em {formatCountdown(due - clock)}
        </h1>
        <p className="text-sm text-muted-foreground">
          {session.learning.length} {session.learning.length === 1 ? 'pergunta volta' : 'perguntas voltam'} em breve (curto prazo).
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          <Button size="lg" onClick={() => setSession((s) => skipWait(s))}>
            Rever agora
          </Button>
          <Button size="lg" variant="outline" onClick={() => setSession((s) => endSession(s))}>
            Encerrar sessão
          </Button>
        </div>
      </section>
    )
  }

  const card = session.current as Card

  function handleAnswered(a: AnswerInput) {
    setSaveError(null)
    setPending((prev) => ({ answer: a, reviewId: prev?.reviewId ?? crypto.randomUUID(), answeredAt: prev?.answeredAt ?? now() }))
  }

  async function finish(schedule: Schedule | null) {
    if (!pending) return
    if (mode === 'review' && schedule) {
      setSaving(true)
      setSaveError(null)
      try {
        await onRecord({
          reviewId: pending.reviewId,
          cardId: card.id,
          result: pending.answer.result,
          typedAnswer: pending.answer.typedAnswer,
          answeredAt: pending.answeredAt,
          schedule,
        })
      } catch (e) {
        setSaveError(e instanceof Error ? e.message : 'Não foi possível salvar sua resposta.')
        setSaving(false)
        return
      }
      setSaving(false)
    }
    setSession((s) => answer(s, { ...pending.answer, schedule }, pending.answeredAt))
    setPending(null)
  }

  const answered = session.answers.length
  const remaining = session.pending.length + session.learning.length + 1
  const modeParam = mode === 'free' ? 'livre' : 'revisao'

  return (
    <section className="grid gap-5 pt-2" aria-label="Sessão de estudo">
      <div className="grid gap-2">
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            {answered} {answered === 1 ? 'respondida' : 'respondidas'} · {remaining} {remaining === 1 ? 'restante' : 'restantes'}
          </span>
          <Link to={exitTo} className="underline-offset-4 hover:underline">
            Sair
          </Link>
        </div>
        <div
          role="progressbar"
          aria-label="Progresso da sessão"
          aria-valuemin={0}
          aria-valuemax={answered + remaining}
          aria-valuenow={answered}
          className="h-2 overflow-hidden rounded-full bg-muted"
        >
          <div className="h-full bg-primary transition-[width]" style={{ width: `${(answered / (answered + remaining)) * 100}%` }} />
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        {mode === 'free' ? 'Estudo livre' : 'Revisão'} · {CARD_TYPE_LABELS[card.type]} · {subjectNames.get(card.subjectId) ?? 'Sem assunto'}
      </p>

      {/* key: reinicia o estado interno da pergunta a cada resposta */}
      <div key={`${answered}-${card.id}`} className="grid gap-5 rounded-2xl border bg-card p-5 shadow-sm">
        {card.type === 'true_false' ? <TrueFalseQuestion card={card} onAnswered={handleAnswered} /> : null}
        {card.type === 'multiple_choice' ? <MultipleChoiceQuestion card={card} onAnswered={handleAnswered} /> : null}
        {card.type === 'written' ? <WrittenQuestion card={card} onAnswered={handleAnswered} /> : null}
      </div>

      {pending ? (
        <div className="grid gap-3">
          {pending.answer.result === 'wrong' ? (
            <p className="reveal rounded-lg border bg-muted/50 p-3 text-sm">
              <span className="font-medium">Assunto a revisar:</span> {subjectNames.get(card.subjectId) ?? 'Sem assunto'}{' '}
              <Link
                className="text-primary underline-offset-4 hover:underline"
                to={`/pastas/${folderId}/estudar?assunto=${card.subjectId}&modo=${modeParam}`}
                target="_blank"
                rel="noopener"
              >
                Estudar este assunto (abre em nova aba)
              </Link>
            </p>
          ) : null}

          {mode === 'review' ? (
            <ScheduleChoice saving={saving} error={saveError} onChoose={(s) => void finish(s)} />
          ) : (
            <Button size="lg" autoFocus onClick={() => void finish(null)}>
              Próxima
            </Button>
          )}
        </div>
      ) : null}
    </section>
  )
}