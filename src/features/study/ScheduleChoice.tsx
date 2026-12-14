import { Clock, Hourglass, Ban } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { SCHEDULE_LABELS, type Schedule } from '@/domain/scheduler'

const ICONS = { short: Clock, long: Hourglass, none: Ban } as const
const ORDER: Schedule[] = ['short', 'long', 'none']

type Props = {
  saving: boolean
  error: string | null
  onChoose: (schedule: Schedule) => void
}

/** Escolha de quando rever a pergunta (vale para todos os tipos). */
export function ScheduleChoice({ saving, error, onChoose }: Props) {
  return (
    <div role="group" aria-label="Quando rever esta pergunta?" className="reveal grid gap-2">
      <p className="text-sm font-medium">Quando rever esta pergunta?</p>
      <div className="grid grid-cols-3 gap-2">
        {ORDER.map((schedule) => {
          const Icon = ICONS[schedule]
          const { label, hint } = SCHEDULE_LABELS[schedule]
          return (
            <Button
              key={schedule}
              type="button"
              variant="outline"
              disabled={saving}
              className="h-auto min-h-16 flex-col gap-0.5 px-2 py-2 whitespace-normal"
              onClick={() => onChoose(schedule)}
            >
              <Icon className="size-5" aria-hidden="true" />
              <span>{label}</span>
              <span className="text-xs font-normal text-muted-foreground">{hint}</span>
            </Button>
          )
        })}
      </div>
      {saving ? (
        <p role="status" className="text-sm text-muted-foreground">
          Salvando…
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error} Escolha de novo para tentar outra vez.
        </p>
      ) : null}
    </div>
  )
}