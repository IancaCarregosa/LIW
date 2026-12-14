import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Pencil, Play, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { foldersRepository } from '@/data/repositories/folders'
import { useAuth } from '@/features/auth/auth-context'
import { CardsPanel } from '@/features/folders/CardsPanel'
import { FolderFormDialog } from '@/features/folders/FolderFormDialog'
import { SubjectsPanel } from '@/features/folders/SubjectsPanel'
import { keys, useCards, useFolder, useProgress, useSubjects } from '@/features/folders/queries'
import { selectReviewCards } from '@/domain/scheduler'
import { canCreateCards, canManageFolder, canManageSubjects } from '@/domain/permissions'

function StudyButtons({
  folderId,
  subjectId,
  subjectName,
  total,
  reviewCount,
}: {
  folderId: string
  subjectId: string | null
  subjectName: string | null
  total: number
  /** null enquanto o progresso carrega. */
  reviewCount: number | null
}) {
  const scope = subjectName ? `"${subjectName}"` : 'a pasta'
  const query = subjectId ? `&assunto=${subjectId}` : ''
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {reviewCount === null || reviewCount === 0 ? (
        <Button size="lg" disabled>
          <Play aria-hidden="true" />
          {reviewCount === null ? 'Revisar…' : 'Nenhuma revisão pendente'}
        </Button>
      ) : (
        <Button size="lg" asChild>
          <Link to={`/pastas/${folderId}/estudar?modo=revisao${query}`}>
            <Play aria-hidden="true" />
            Revisar ({reviewCount})
          </Link>
        </Button>
      )}
      {total === 0 ? (
        <Button size="lg" variant="outline" disabled>
          Estudo livre
        </Button>
      ) : (
        <Button size="lg" variant="outline" asChild title={`Todas as perguntas d${scope === 'a pasta' ? 'a pasta' : 'o assunto'}, sem alterar o agendamento`}>
          <Link to={`/pastas/${folderId}/estudar?modo=livre${query}`}>Estudo livre ({total})</Link>
        </Button>
      )}
    </div>
  )
}

export default function FolderPage() {
  const { folderId = '' } = useParams()
  const { user } = useAuth()
  const userId = user?.id ?? ''
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const folder = useFolder(folderId, userId)
  const subjects = useSubjects(folderId)
  const cards = useCards(folderId)
  const progress = useProgress()

  const remove = useMutation({
    mutationFn: () => foldersRepository.remove(folderId),
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: keys.folder(folderId) })
      await queryClient.invalidateQueries({ queryKey: keys.folders })
      navigate('/', { replace: true })
    },
  })

  if (folder.isLoading) return <p role="status" className="pt-4 text-sm text-muted-foreground">Carregando…</p>
  if (folder.isError) {
    return (
      <p role="alert" className="pt-4 text-sm text-destructive">
        {folder.error.message}
      </p>
    )
  }
  if (!folder.data) {
    return (
      <section className="space-y-2 pt-4">
        <h1 className="text-xl font-semibold">Pasta não encontrada</h1>
        <p className="text-sm text-muted-foreground">Ela não existe ou você não tem acesso.</p>
        <Link className="text-primary underline-offset-4 hover:underline" to="/">
          Voltar às pastas
        </Link>
      </section>
    )
  }

  const { folder: data, role } = folder.data
  const subjectList = subjects.data ?? []
  const cardList = cards.data ?? []
  const requested = searchParams.get('assunto')
  const selectedId = requested && subjectList.some((s) => s.id === requested) ? requested : null

  const scopedCards = selectedId ? cardList.filter((c) => c.subjectId === selectedId) : cardList
  const suspendedIds = new Set((progress.data ?? []).filter((p) => p.suspended).map((p) => p.cardId))

  const countBySubject = new Map<string, number>()
  for (const c of cardList) countBySubject.set(c.subjectId, (countBySubject.get(c.subjectId) ?? 0) + 1)

  function selectSubject(id: string | null) {
    setSearchParams(id ? { assunto: id } : {}, { replace: true })
  }

  const roleLabel = role.isOwner ? 'Você é o dono' : role.canCreate ? 'Pode criar perguntas' : 'Somente estudo'

  return (
    <section className="space-y-6 pt-2">
      <Link to="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden="true" />
        Pastas
      </Link>

      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="mt-1 size-10 shrink-0 rounded-lg" style={{ backgroundColor: data.color }} />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-semibold">{data.name}</h1>
          <p className="text-sm text-muted-foreground">{roleLabel}</p>
        </div>
        {canManageFolder(role) ? (
          <div className="flex shrink-0">
            <Button size="icon" variant="ghost" aria-label="Editar pasta" onClick={() => setEditing(true)}>
              <Pencil aria-hidden="true" />
            </Button>
            <Button size="icon" variant="ghost" aria-label="Excluir pasta" onClick={() => setDeleting(true)}>
              <Trash2 aria-hidden="true" />
            </Button>
          </div>
        ) : null}
      </div>

      <StudyButtons
        folderId={folderId}
        subjectId={selectedId}
        subjectName={subjectList.find((x) => x.id === selectedId)?.name ?? null}
        total={scopedCards.length}
        reviewCount={progress.data ? selectReviewCards(scopedCards, progress.data, Date.now()).length : null}
      />

      {subjects.isError ? <p role="alert" className="text-sm text-destructive">{subjects.error.message}</p> : null}
      <SubjectsPanel
        folderId={folderId}
        subjects={subjectList}
        countBySubject={countBySubject}
        totalCards={cardList.length}
        selectedId={selectedId}
        onSelect={selectSubject}
        canManage={canManageSubjects(role)}
      />

      {cards.isError ? <p role="alert" className="text-sm text-destructive">{cards.error.message}</p> : null}
      <CardsPanel
        folderId={folderId}
        cards={cardList}
        subjects={subjectList}
        selectedSubjectId={selectedId}
        role={role}
        userId={userId}
        canCreate={canCreateCards(role)}
        suspendedIds={suspendedIds}
      />

      <FolderFormDialog open={editing} onOpenChange={setEditing} folder={data} />
      <ConfirmDialog
        open={deleting}
        onOpenChange={(open) => {
          setDeleting(open)
          if (!open) remove.reset()
        }}
        title="Excluir pasta?"
        description={`A pasta "${data.name}", todos os seus assuntos e perguntas e o progresso de todos os membros serão excluídos. Esta ação não pode ser desfeita.`}
        confirmLabel="Excluir pasta"
        pending={remove.isPending}
        error={remove.isError ? remove.error.message : null}
        onConfirm={() => remove.mutate()}
      />
    </section>
  )
}