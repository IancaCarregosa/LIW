import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { reviewsRepository } from '@/data/repositories/reviews'
import { selectReviewCards, type Progress } from '@/domain/scheduler'
import type { SessionMode } from '@/domain/session'
import type { Card, Subject } from '@/domain/types'
import { useAuth } from '@/features/auth/auth-context'
import { keys, useCards, useFolder, useProgress, useSubjects } from '@/features/folders/queries'
import { StudySession } from '@/features/study/StudySession'

function Message({ title, text, folderId, children }: { title: string; text: string; folderId: string; children?: React.ReactNode }) {
  return (
    <section className="space-y-2 pt-4">
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="text-sm text-muted-foreground">{text}</p>
      {children}
      <div>
        <Link className="text-primary underline-offset-4 hover:underline" to={`/pastas/${folderId}`}>
          Voltar à pasta
        </Link>
      </div>
    </section>
  )
}

type LauncherProps = {
  folderId: string
  mode: SessionMode
  subjectId: string | null
  cards: Card[]
  progress: Progress[]
  subjects: Subject[]
  onRestart: () => void
}

/** Congela a seleção de perguntas no início da rodada (não muda enquanto a sessão corre). */
function StudyLauncher({ folderId, mode, subjectId, cards, progress, subjects, onRestart }: LauncherProps) {
  const [selected] = useState(() => {
    const scoped = cards.filter((c) => subjectId === null || c.subjectId === subjectId)
    return mode === 'review' ? selectReviewCards(scoped, progress, Date.now()) : scoped
  })

  if (selected.length === 0) {
    const freeLink = `/pastas/${folderId}/estudar?modo=livre${subjectId ? `&assunto=${subjectId}` : ''}`
    return mode === 'review' ? (
      <Message folderId={folderId} title="Nenhuma revisão pendente" text="Tudo em dia por aqui. Volte mais tarde ou faça um estudo livre.">
        <Link className="text-primary underline-offset-4 hover:underline" to={freeLink}>
          Estudo livre
        </Link>
      </Message>
    ) : (
      <Message folderId={folderId} title="Nada para estudar" text="Não há perguntas neste escopo ainda." />
    )
  }

  return (
    <StudySession
      cards={selected}
      mode={mode}
      folderId={folderId}
      subjectNames={new Map(subjects.map((s) => [s.id, s.name]))}
      exitTo={subjectId ? `/pastas/${folderId}?assunto=${subjectId}` : `/pastas/${folderId}`}
      onRestart={onRestart}
      onRecord={(input) => reviewsRepository.record(input)}
    />
  )
}

export default function StudyPage() {
  const { folderId = '' } = useParams()
  const [searchParams] = useSearchParams()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const folder = useFolder(folderId, user?.id ?? '')
  const subjects = useSubjects(folderId)
  const cards = useCards(folderId)
  const progress = useProgress()
  const [round, setRound] = useState(0)

  const mode: SessionMode = searchParams.get('modo') === 'livre' ? 'free' : 'review'
  // Na Revisão, o progresso precisa estar atualizado antes de montar a sessão.
  const waitingProgress = mode === 'review' && !progress.isFetchedAfterMount

  if (folder.isLoading || subjects.isLoading || cards.isLoading || (waitingProgress && !progress.isError)) {
    return <p role="status" className="pt-4 text-sm text-muted-foreground">Carregando…</p>
  }
  if (folder.isError || cards.isError || subjects.isError || (mode === 'review' && progress.isError)) {
    return <Message folderId={folderId} title="Erro ao carregar" text="Não foi possível carregar as perguntas. Tente novamente." />
  }
  if (!folder.data) {
    return <Message folderId={folderId} title="Pasta não encontrada" text="Ela não existe ou você não tem acesso." />
  }

  const subjectList = subjects.data ?? []
  const requested = searchParams.get('assunto')
  const subjectId = requested && subjectList.some((s) => s.id === requested) ? requested : null

  async function restart() {
    // Busca o progresso de novo para a nova rodada refletir o que acabou de ser respondido.
    await queryClient.refetchQueries({ queryKey: keys.progress })
    setRound((r) => r + 1)
  }

  return (
    <StudyLauncher
      key={round}
      folderId={folderId}
      mode={mode}
      subjectId={subjectId}
      cards={cards.data ?? []}
      progress={progress.data ?? []}
      subjects={subjectList}
      onRestart={() => void restart()}
    />
  )
}