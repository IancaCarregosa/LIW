import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import type { SessionAnswer, SessionMode } from '@/domain/session'
import { summarize } from '@/domain/session'
import { subjectStats } from '@/domain/stats'

type Props = {
  answers: SessionAnswer[]
  mode: SessionMode
  folderId: string
  exitTo: string
  subjectNames: Map<string, string>
  onRestart: () => void
}

const percent = (rate: number) => `${Math.round(rate * 100)}%`

export function SessionSummary({ answers, mode, folderId, exitTo, subjectNames, onRestart }: Props) {
  const totals = summarize(answers)
  const stats = subjectStats(answers)
  const toReview = stats.filter((s) => s.errorRate > 0)
  const modeParam = mode === 'free' ? 'livre' : 'revisao'

  return (
    <section className="reveal grid gap-5 pt-4" aria-labelledby="done-title">
      <h1 id="done-title" className="text-2xl font-semibold">
        Sessão concluída
      </h1>

      <dl className="grid grid-cols-3 gap-2 text-center">
        {(
          [
            ['Acertos', totals.correct],
            ['Parciais', totals.partial],
            ['Erros', totals.wrong],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="rounded-xl border bg-card p-4">
            <dd className="text-3xl font-semibold">{value}</dd>
            <dt className="text-sm text-muted-foreground">{label}</dt>
          </div>
        ))}
      </dl>

      {totals.total > 0 ? (
        <section aria-labelledby="review-subjects" className="grid gap-2">
          <h2 id="review-subjects" className="text-lg font-semibold">
            Assuntos a revisar
          </h2>
          {toReview.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum erro nesta sessão. Bom trabalho!</p>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">Ordenados pela taxa de erro (erros + ½ × parciais, sobre as respostas).</p>
              <ul className="divide-y rounded-xl border bg-card">
                {toReview.map((s) => (
                  <li key={s.subjectId} className="flex items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{subjectNames.get(s.subjectId) ?? 'Sem assunto'}</p>
                      <p className="text-sm text-muted-foreground">
                        {percent(s.errorRate)} de erro · {s.wrong} {s.wrong === 1 ? 'erro' : 'erros'}, {s.partial}{' '}
                        {s.partial === 1 ? 'parcial' : 'parciais'} em {s.total}
                      </p>
                    </div>
                    <Button size="sm" variant="outline" asChild>
                      <Link to={`/pastas/${folderId}/estudar?assunto=${s.subjectId}&modo=${modeParam}`}>Estudar</Link>
                    </Button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      ) : null}

      <div className="grid gap-2 sm:grid-cols-2">
        <Button size="lg" onClick={onRestart}>
          {mode === 'review' ? 'Buscar mais revisões' : 'Estudar de novo'}
        </Button>
        <Button size="lg" variant="outline" asChild>
          <Link to={exitTo}>Voltar à pasta</Link>
        </Button>
      </div>
    </section>
  )
}