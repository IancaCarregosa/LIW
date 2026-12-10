import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { subjectsRepository } from '@/data/repositories/subjects'
import { SubjectDialog } from '@/features/folders/SubjectDialog'
import { keys } from '@/features/folders/queries'
import type { Subject } from '@/domain/types'
import { cn } from '@/lib/utils'

type Props = {
  folderId: string
  subjects: Subject[]
  countBySubject: Map<string, number>
  totalCards: number
  selectedId: string | null
  onSelect: (id: string | null) => void
  canManage: boolean
}

export function SubjectsPanel({ folderId, subjects, countBySubject, totalCards, selectedId, onSelect, canManage }: Props) {
  const queryClient = useQueryClient()
  const [dialog, setDialog] = useState<{ subject?: Subject } | null>(null)
  const [toDelete, setToDelete] = useState<Subject | null>(null)

  const remove = useMutation({
    mutationFn: (id: string) => subjectsRepository.remove(id),
    onSuccess: async (_data, id) => {
      if (selectedId === id) onSelect(null)
      setToDelete(null)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.subjects(folderId) }),
        queryClient.invalidateQueries({ queryKey: keys.cards(folderId) }),
      ])
    },
  })

  const deleteCount = toDelete ? (countBySubject.get(toDelete.id) ?? 0) : 0

  return (
    <section className="space-y-2" aria-labelledby="subjects-heading">
      <div className="flex items-center justify-between gap-2">
        <h2 id="subjects-heading" className="text-lg font-semibold">
          Assuntos
        </h2>
        {canManage ? (
          <Button size="sm" variant="outline" onClick={() => setDialog({})}>
            <Plus aria-hidden="true" />
            Novo assunto
          </Button>
        ) : null}
      </div>

      {subjects.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {canManage ? 'Crie um assunto para organizar suas perguntas.' : 'O dono ainda não criou assuntos nesta pasta.'}
        </p>
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          <li>
            <button
              type="button"
              aria-pressed={selectedId === null}
              onClick={() => onSelect(null)}
              className={cn(
                'flex w-full items-center justify-between rounded-t-xl px-4 py-3 text-left text-sm outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50',
                selectedId === null && 'font-semibold',
              )}
            >
              <span>Todos os assuntos</span>
              <span className="text-muted-foreground">{totalCards}</span>
            </button>
          </li>
          {subjects.map((s) => (
            <li key={s.id} className="flex items-center">
              <button
                type="button"
                aria-pressed={selectedId === s.id}
                onClick={() => onSelect(selectedId === s.id ? null : s.id)}
                className={cn(
                  'flex min-w-0 flex-1 items-center justify-between gap-2 px-4 py-3 text-left text-sm outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50',
                  selectedId === s.id && 'font-semibold',
                )}
              >
                <span className="truncate">{s.name}</span>
                <span className="text-muted-foreground">{countBySubject.get(s.id) ?? 0}</span>
              </button>
              {canManage ? (
                <div className="flex pr-2">
                  <Button size="icon" variant="ghost" aria-label={`Renomear ${s.name}`} onClick={() => setDialog({ subject: s })}>
                    <Pencil aria-hidden="true" />
                  </Button>
                  <Button size="icon" variant="ghost" aria-label={`Excluir ${s.name}`} onClick={() => setToDelete(s)}>
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {dialog ? (
        <SubjectDialog
          open
          onOpenChange={(open) => {
            if (!open) setDialog(null)
          }}
          folderId={folderId}
          {...(dialog.subject ? { subject: dialog.subject } : {})}
        />
      ) : null}

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => {
          if (!open) {
            setToDelete(null)
            remove.reset()
          }
        }}
        title="Excluir assunto?"
        description={
          deleteCount > 0
            ? `O assunto "${toDelete?.name ?? ''}" e suas ${deleteCount} ${deleteCount === 1 ? 'pergunta' : 'perguntas'} serão excluídos para todos os membros. Esta ação não pode ser desfeita.`
            : `O assunto "${toDelete?.name ?? ''}" será excluído. Esta ação não pode ser desfeita.`
        }
        confirmLabel="Excluir assunto"
        pending={remove.isPending}
        error={remove.isError ? remove.error.message : null}
        onConfirm={() => toDelete && remove.mutate(toDelete.id)}
      />
    </section>
  )
}
