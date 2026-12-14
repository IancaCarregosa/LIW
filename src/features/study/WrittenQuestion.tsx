import { Check, CircleDot, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { diffWords, type Segment } from '@/domain/diff'
import { LIMITS } from '@/domain/limits'
import { RESULT_LABELS, type Result } from '@/domain/types'
import { Explanation, QuestionPrompt } from '@/features/study/feedback'
import type { QuestionProps } from '@/features/study/answer-types'
import { cn } from '@/lib/utils'

const WORD_STYLES: Record<Exclude<Segment['status'], 'plain'>, { className: string; sr: string }> = {
  match: { className: 'rounded-sm bg-emerald-600/20', sr: '' },
  accent: { className: 'rounded-sm bg-amber-500/25 underline decoration-wavy underline-offset-4', sr: ' (diferença de acento)' },
  missing: { className: 'rounded-sm bg-red-600/20 font-semibold', sr: ' (ausente na sua resposta)' },
  extra: { className: 'rounded-sm bg-red-600/20 line-through', sr: ' (excedente)' },
}

function Highlighted({ segments }: { segments: Segment[] }) {
  return (
    <p className="leading-relaxed break-words whitespace-pre-wrap">
      {segments.map((s, i) => {
        if (s.status === 'plain') return <span key={i}>{s.text}</span>
        const style = WORD_STYLES[s.status]
        return (
          <span key={i} className={style.className}>
            {s.text}
            {style.sr ? <span className="sr-only">{style.sr}</span> : null}
          </span>
        )
      })}
    </p>
  )
}

const SELF_EVAL: { result: Result; icon: typeof Check }[] = [
  { result: 'correct', icon: Check },
  { result: 'partial', icon: CircleDot },
  { result: 'wrong', icon: X },
]

export function WrittenQuestion({ card, onAnswered }: QuestionProps<'written'>) {
  const [typed, setTyped] = useState('')
  const [revealed, setRevealed] = useState(false)
  const [chosen, setChosen] = useState<Result | null>(null)
  const diff = useMemo(() => (revealed ? diffWords(card.answer.text, typed) : null), [revealed, card.answer.text, typed])

  return (
    <div className="grid gap-5">
      <QuestionPrompt>{card.prompt}</QuestionPrompt>

      {!revealed ? (
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            setRevealed(true)
          }}
        >
          <label htmlFor="typed-answer" className="sr-only">
            Sua resposta
          </label>
          <Textarea
            id="typed-answer"
            autoFocus
            rows={5}
            maxLength={LIMITS.answerText}
            placeholder="Digite sua resposta…"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault()
                setRevealed(true)
              }
            }}
          />
          <Button type="submit" size="lg">
            Confirmar
          </Button>
        </form>
      ) : diff ? (
        <div className="reveal grid gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <section aria-label="Sua resposta" className="grid content-start gap-2 rounded-lg border p-4">
              <h2 className="text-sm font-medium text-muted-foreground">Sua resposta</h2>
              {typed.trim() === '' ? (
                <p className="text-muted-foreground italic">(em branco)</p>
              ) : (
                <Highlighted segments={diff.typed} />
              )}
            </section>
            <section aria-label="Gabarito" className="grid content-start gap-2 rounded-lg border p-4">
              <h2 className="text-sm font-medium text-muted-foreground">Gabarito</h2>
              <Highlighted segments={diff.expected} />
            </section>
          </div>

          <ul aria-label="Legenda" className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <li>
              <span className={cn(WORD_STYLES.match.className, 'px-1')}>acertada</span> ({diff.counts.match})
            </li>
            <li>
              <span className={cn(WORD_STYLES.missing.className, 'px-1')}>ausente</span> ({diff.counts.missing})
            </li>
            <li>
              <span className={cn(WORD_STYLES.extra.className, 'px-1')}>excedente</span> ({diff.counts.extra})
            </li>
            {diff.counts.accent > 0 ? (
              <li>
                <span className={cn(WORD_STYLES.accent.className, 'px-1')}>acento</span> ({diff.counts.accent})
              </li>
            ) : null}
          </ul>

          <Explanation text={card.explanation} />

          <div role="group" aria-label="Como você se saiu?" className="grid gap-2">
            <p className="text-sm font-medium">O destaque é só um apoio. Como você avalia sua resposta?</p>
            <div className="grid grid-cols-3 gap-2">
              {SELF_EVAL.map(({ result, icon: Icon }) => (
                <Button
                  key={result}
                  type="button"
                  variant={chosen === result ? 'default' : 'outline'}
                  aria-pressed={chosen === result}
                  className="h-16 flex-col gap-1 text-base"
                  onClick={() => {
                    setChosen(result)
                    onAnswered({ result, typedAnswer: typed })
                  }}
                >
                  <Icon className="size-5" aria-hidden="true" />
                  {RESULT_LABELS[result]}
                </Button>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}