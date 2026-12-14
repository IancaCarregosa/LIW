import { Check, X } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { gradeMultipleChoice } from '@/domain/grading'
import { Explanation, QuestionPrompt, ResultBanner } from '@/features/study/feedback'
import type { QuestionProps } from '@/features/study/answer-types'
import { cn } from '@/lib/utils'

export function MultipleChoiceQuestion({ card, onAnswered }: QuestionProps<'multiple_choice'>) {
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [submitted, setSubmitted] = useState(false)
  const options = card.answer.options
  const result = submitted ? gradeMultipleChoice(options, selected) : null

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <div className="grid gap-5">
      <QuestionPrompt>{card.prompt}</QuestionPrompt>

      <fieldset className="grid gap-2" disabled={submitted}>
        <legend className="mb-1 text-sm text-muted-foreground">Marque todas as corretas</legend>
        {options.map((o) => {
          const isSelected = selected.has(o.id)
          const missed = submitted && o.correct && !isSelected
          const wrongPick = submitted && isSelected && !o.correct
          const rightPick = submitted && isSelected && o.correct
          return (
            <label
              key={o.id}
              className={cn(
                'flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 transition-colors has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50',
                !submitted && 'hover:bg-accent',
                !submitted && isSelected && 'border-primary bg-primary/10',
                (rightPick || missed) && 'border-emerald-600 bg-emerald-600/10',
                wrongPick && 'border-red-600 bg-red-600/10',
                submitted && 'cursor-default',
              )}
            >
              <input
                type="checkbox"
                checked={isSelected}
                onChange={() => toggle(o.id)}
                className="size-5 shrink-0 accent-[var(--primary)]"
              />
              <span className="min-w-0 flex-1 break-words">{o.text}</span>
              {submitted && o.correct ? (
                <span className="flex shrink-0 items-center gap-1 text-sm font-medium text-emerald-800 dark:text-emerald-300">
                  <Check className="size-4" aria-hidden="true" />
                  {missed ? 'Correta (não marcada)' : 'Correta'}
                </span>
              ) : null}
              {wrongPick ? (
                <span className="flex shrink-0 items-center gap-1 text-sm font-medium text-red-800 dark:text-red-300">
                  <X className="size-4" aria-hidden="true" />
                  Incorreta
                </span>
              ) : null}
            </label>
          )
        })}
      </fieldset>

      {!submitted ? (
        <Button
          size="lg"
          disabled={selected.size === 0}
          onClick={() => {
            setSubmitted(true)
            onAnswered({ result: gradeMultipleChoice(options, selected), typedAnswer: null })
          }}
        >
          Confirmar
        </Button>
      ) : result ? (
        <div className="grid gap-3">
          <ResultBanner result={result} />
          <Explanation text={card.explanation} />
        </div>
      ) : null}
    </div>
  )
}