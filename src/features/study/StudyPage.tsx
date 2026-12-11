import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useAuth } from '@/features/auth/auth-context'
import { useCards, useFolder, useSubjects } from '@/features/folders/queries'
import { StudySession } from '@/features/study/StudySession'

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

export default function StudyPage() {
  const { folderId = '' } = useParams()
  const [searchParams] = useSearchParams()
  const { user } = useAuth()
  const folder = useFolder(folderId, user?.id ?? '')
  const subjects = useSubjects(folderId)
  const cards = useCards(folderId)
  const [round, setRound] = useState(0)

  if (folder.isLoading || subjects.isLoading || cards.isLoading) {
    return <p role="status" className="pt-4 text-sm text-muted-foreground">Carregando…</p>
  }
  if (folder.isError || cards.isError || subjects.isError) {
    return <Message folderId={folderId} title="Erro ao carregar" text="Não foi possível carregar as perguntas. Tente novamente." />
  }
  if (!folder.data) {
    return <Message folderId={folderId} title="Pasta não encontrada" text="Ela não existe ou você não tem acesso." />
  }

  const subjectList = subjects.data ?? []
  const requested = searchParams.get('assunto')
  const subjectId = requested && subjectList.some((s) => s.id === requested) ? requested : null
  const studied = (cards.data ?? []).filter((c) => subjectId === null || c.subjectId === subjectId)

  if (studied.length === 0) {
    return <Message folderId={folderId} title="Nada para estudar" text="Não há perguntas neste escopo ainda." />
  }

  const exitTo = subjectId ? `/pastas/${folderId}?assunto=${subjectId}` : `/pastas/${folderId}`
  const subjectNames = new Map(subjectList.map((s) => [s.id, s.name]))

  return (
    <StudySession
      key={round}
      cards={studied}
      subjectNames={subjectNames}
      exitTo={exitTo}
      onRestart={() => setRound((r) => r + 1)}
    />
  )
}