import { CheckCircle2, CircleDot, XCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Result } from '@/domain/types'
import { cn } from '@/lib/utils'

const STYLES: Record<Result, { label: string; icon: typeof CheckCircle2; className: string }> = {
  correct: {
    label: 'Você acertou',
    icon: CheckCircle2,
    className: 'border-emerald-600/40 bg-emerald-600/10 text-emerald-800 dark:text-emerald-300',
  },
  partial: {
    label: 'Parcialmente',
    icon: CircleDot,
    className: 'border-amber-600/40 bg-amber-600/10 text-amber-800 dark:text-amber-300',
  },
  wrong: {
    label: 'Você errou',
    icon: XCircle,
    className: 'border-red-600/40 bg-red-600/10 text-red-800 dark:text-red-300',
  },
}

/** Resultado indicado por ícone e texto (não só por cor). */
export function ResultBanner({ result }: { result: Result }) {
  const { label, icon: Icon, className } = STYLES[result]
  return (
    <p role="status" className={cn('reveal flex items-center gap-2 rounded-lg border px-4 py-3 font-medium', className)}>
      <Icon className="size-5" aria-hidden="true" />
      {label}
    </p>
  )
}

export function Explanation({ text }: { text: string | null }) {
  if (!text) return null
  return (
    <div className="reveal rounded-lg border bg-muted/50 p-4 text-sm">
      <p className="mb-1 font-medium">Explicação</p>
      <p className="whitespace-pre-wrap break-words">{text}</p>
    </div>
  )
}

export function QuestionPrompt({ children }: { children: ReactNode }) {
  return <p className="text-xl font-medium break-words whitespace-pre-wrap">{children}</p>
}