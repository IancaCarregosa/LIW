import { useMutation, useQueryClient } from '@tanstack/react-query'
import { FileUp, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { cardsRepository } from '@/data/repositories/cards'
import { keys } from '@/features/folders/queries'
import { canEditCard } from '@/domain/permissions'
import { CARD_TYPE_LABELS, type Card, type FolderRole, type Subject } from '@/domain/types'

type Props = {
  folderId: string
  cards: Card[]
  subjects: Subject[]
  selectedSubjectId: string | null
  role: FolderRole
  userId: string
  canCreate: boolean
}

export function CardsPanel({ folderId, cards, subjects, selectedSubjectId, role, userId, canCreate }: Props) {
  const queryClient = useQueryClient()
  const [toDelete, setToDelete] = useState<Card | null>(null)
  const subjectName = new Map(subjects.map((s) => [s.id, s.name]))
  const visible = selectedSubjectId ? cards.filter((c) => c.subjectId === selectedSubjectId) : cards
  const query = selectedSubjectId ? `?assunto=${selectedSubjectId}` : ''

  const remove = useMutation({
    mutationFn: (id: string) => cardsRepository.remove(id),
    onSuccess: async () => {
      setToDelete(null)
      await queryClient.invalidateQueries({ queryKey: keys.cards(folderId) })
    },
  })

  return (
    <section className="space-y-2" aria-labelledby="cards-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="cards-heading" className="text-lg font-semibold">
          Perguntas <span className="text-muted-foreground">({visible.length})</span>
        </h2>
        {canCreate ? (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" asChild>
              <Link to={`/pastas/${folderId}/importar`}>
                <FileUp aria-hidden="true" />
                Importar
              </Link>
            </Button>
            <Button size="sm" asChild>
              <Link to={`/pastas/${folderId}/perguntas/nova${query}`}>
                <Plus aria-hidden="true" />
                Nova pergunta
              </Link>
            </Button>
          </div>
        ) : null}
      </div>

      {visible.length === 0 ? (
        <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
          {canCreate ? 'Nenhuma pergunta ainda. Crie uma ou importe de um arquivo.' : 'Nenhuma pergunta nesta pasta ainda.'}
        </p>
      ) : (
        <ul className="space-y-2">
          {visible.map((card) => {
            const editable = canEditCard(role, card.authorId, userId)
            return (
              <li key={card.id} className="flex items-start gap-2 rounded-xl border bg-card p-4">
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-muted-foreground">
                    {CARD_TYPE_LABELS[card.type]} · {subjectName.get(card.subjectId) ?? 'Sem assunto'}
                  </p>
                  <p className="mt-1 line-clamp-2 break-words">{card.prompt}</p>
                </div>
                {editable ? (
                  <div className="flex shrink-0">
                    <Button size="icon" variant="ghost" asChild>
                      <Link to={`/pastas/${folderId}/perguntas/${card.id}/editar`} aria-label="Editar pergunta">
                        <Pencil aria-hidden="true" />
                      </Link>
                    </Button>
                    <Button size="icon" variant="ghost" aria-label="Excluir pergunta" onClick={() => setToDelete(card)}>
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </div>
                ) : null}
              </li>
            )
          })}
        </ul>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => {
          if (!open) {
            setToDelete(null)
            remove.reset()
          }
        }}
        title="Excluir pergunta?"
        description="A pergunta será excluída para todos os membros da pasta. Esta ação não pode ser desfeita."
        confirmLabel="Excluir pergunta"
        pending={remove.isPending}
        error={remove.isError ? remove.error.message : null}
        onConfirm={() => toDelete && remove.mutate(toDelete.id)}
      />
    </section>
  )
}
