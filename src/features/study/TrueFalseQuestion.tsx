import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { gradeTrueFalse } from '@/domain/grading'
import { Explanation, QuestionPrompt, ResultBanner } from '@/features/study/feedback'
import type { QuestionProps } from '@/features/study/answer-types'
import { cn } from '@/lib/utils'

export function TrueFalseQuestion({ card, onAnswered }: QuestionProps<'true_false'>) {
  const [selected, setSelected] = useState<boolean | null>(null)
  const result = selected === null ? null : gradeTrueFalse(card.answer.correct, selected)

  return (
    <div className="grid gap-5">
      <QuestionPrompt>{card.prompt}</QuestionPrompt>

      <div className="grid grid-cols-2 gap-3" role="group" aria-label="Responda">
        {([true, false] as const).map((value) => {
          const isCorrect = card.answer.correct === value
          const answered = selected !== null
          return (
            <Button
              key={String(value)}
              type="button"
              size="lg"
              variant="outline"
              disabled={answered}
              aria-pressed={selected === value}
              onClick={() => {
                setSelected(value)
                onAnswered({ result: gradeTrueFalse(card.answer.correct, value), typedAnswer: null })
              }}
              className={cn(
                'h-16 text-lg disabled:opacity-100',
                answered && isCorrect && 'border-emerald-600 bg-emerald-600/10',
                answered && selected === value && !isCorrect && 'border-red-600 bg-red-600/10',
              )}
            >
              {value ? 'Certo' : 'Errado'}
              {answered && isCorrect ? <span className="text-sm font-normal"> (correta)</span> : null}
              {answered && selected === value && !isCorrect ? <span className="text-sm font-normal"> (sua resposta)</span> : null}
            </Button>
          )
        })}
      </div>

      {result ? (
        <div className="grid gap-3">
          <ResultBanner result={result} />
          <Explanation text={card.explanation} />
        </div>
      ) : null}
    </div>
  )
}