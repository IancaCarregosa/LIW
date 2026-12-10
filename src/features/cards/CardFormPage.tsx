import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { cardsRepository } from '@/data/repositories/cards'
import { useAuth } from '@/features/auth/auth-context'
import { CardForm, type SubmitMode } from '@/features/cards/CardForm'
import { emptyFormValues, valuesFromCard, type CardFormValues } from '@/features/cards/form-schema'
import { keys, useFolder, useSubjects } from '@/features/folders/queries'
import { canCreateCards, canEditCard } from '@/domain/permissions'
import type { CardContent } from '@/domain/types'

function Message({ title, text, folderId }: { title: string; text: string; folderId: string }) {
  return (
    <section className="space-y-2 pt-4">
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="text-sm text-muted-foreground">{text}</p>
      <Link className="text-primary underline-offset-4 hover:underline" to={`/pastas/${folderId}`}>
        Voltar à pasta
      </Link>
    </section>
  )
}

export default function CardFormPage() {
  const { folderId = '', cardId } = useParams()
  const isEdit = cardId !== undefined
  const { user } = useAuth()
  const userId = user?.id ?? ''
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [searchParams] = useSearchParams()
  const [formVersion, setFormVersion] = useState(0)
  const [nextDefaults, setNextDefaults] = useState<CardFormValues | null>(null)
  const [justSaved, setJustSaved] = useState(false)

  const folder = useFolder(folderId, userId)
  const subjects = useSubjects(folderId)
  const card = useQuery({
    queryKey: ['card', cardId],
    queryFn: () => cardsRepository.get(cardId ?? ''),
    enabled: isEdit,
  })

  const save = useMutation({
    mutationFn: async (input: { content: CardContent; subjectId: string; mode: SubmitMode }) => {
      if (isEdit && cardId) await cardsRepository.update(cardId, input.subjectId, input.content)
      else await cardsRepository.create(input.subjectId, userId, input.content)
      return input
    },
    onSuccess: async (input) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.cards(folderId) }),
        queryClient.invalidateQueries({ queryKey: ['card', cardId] }),
      ])
      if (input.mode === 'another') {
        setNextDefaults(emptyFormValues(input.content.type, input.subjectId))
        setFormVersion((v) => v + 1)
        setJustSaved(true)
      } else {
        navigate(`/pastas/${folderId}?assunto=${input.subjectId}`)
      }
    },
  })

  if (folder.isLoading || subjects.isLoading || (isEdit && card.isLoading)) {
    return <p role="status" className="pt-4 text-sm text-muted-foreground">Carregando…</p>
  }
  if (!folder.data) return <Message folderId={folderId} title="Pasta não encontrada" text="Ela não existe ou você não tem acesso." />

  const { role } = folder.data
  const subjectList = subjects.data ?? []

  if (isEdit) {
    if (!card.data) return <Message folderId={folderId} title="Pergunta não encontrada" text="Ela não existe ou foi excluída." />
    if (!canEditCard(role, card.data.authorId, userId)) {
      return <Message folderId={folderId} title="Sem permissão" text="Você não pode editar esta pergunta." />
    }
  } else if (!canCreateCards(role)) {
    return <Message folderId={folderId} title="Sem permissão" text="Você não pode criar perguntas nesta pasta." />
  }

  const requestedSubject = searchParams.get('assunto') ?? ''
  const defaultValues: CardFormValues =
    isEdit && card.data
      ? valuesFromCard(card.data)
      : (nextDefaults ?? emptyFormValues('true_false', subjectList.some((s) => s.id === requestedSubject) ? requestedSubject : ''))

  return (
    <section className="space-y-4 pt-2">
      <Link to={`/pastas/${folderId}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden="true" />
        Voltar à pasta
      </Link>
      <h1 className="text-2xl font-semibold">{isEdit ? 'Editar pergunta' : 'Nova pergunta'}</h1>

      {subjectList.length === 0 ? (
        <p className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
          {role.isOwner
            ? 'Crie ao menos um assunto na pasta antes de adicionar perguntas.'
            : 'O dono ainda não criou assuntos nesta pasta, então não é possível criar perguntas.'}
        </p>
      ) : (
        <>
          {justSaved ? (
            <p role="status" className="text-sm text-muted-foreground">
              Pergunta salva. Você pode criar a próxima.
            </p>
          ) : null}
          <CardForm
            key={formVersion}
            subjects={subjectList}
            defaultValues={defaultValues}
            lockType={isEdit}
            pending={save.isPending}
            error={save.isError ? save.error.message : null}
            allowCreateAnother={!isEdit}
            onSubmit={(content, subjectId, mode) => {
              setJustSaved(false)
              save.mutate({ content, subjectId, mode })
            }}
          />
        </>
      )}
    </section>
  )
}
