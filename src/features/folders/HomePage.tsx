import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/auth-context'
import { FolderCard } from '@/features/folders/FolderCard'
import { FolderFormDialog } from '@/features/folders/FolderFormDialog'
import { useFolders } from '@/features/folders/queries'

export default function HomePage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [creating, setCreating] = useState(false)
  const folders = useFolders()

  const all = folders.data ?? []
  const mine = all.filter((f) => f.ownerId === user?.id)
  const shared = all.filter((f) => f.ownerId !== user?.id)

  return (
    <section className="space-y-6 pt-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Pastas</h1>
        <Button onClick={() => setCreating(true)}>
          <Plus aria-hidden="true" />
          Nova pasta
        </Button>
      </div>

      {folders.isLoading ? <p role="status" className="text-sm text-muted-foreground">Carregando…</p> : null}
      {folders.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {folders.error.message}{' '}
          <button className="underline" onClick={() => void folders.refetch()}>
            Tentar de novo
          </button>
        </p>
      ) : null}

      {folders.isSuccess && all.length === 0 ? (
        <div className="rounded-xl border border-dashed p-8 text-center">
          <p className="font-medium">Você ainda não tem pastas</p>
          <p className="mt-1 text-sm text-muted-foreground">Crie uma pasta para começar a montar seus flashcards.</p>
        </div>
      ) : null}

      {mine.length > 0 ? (
        <div className="space-y-2">
          <h2 className="text-sm font-medium text-muted-foreground">Minhas pastas</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {mine.map((f) => (
              <FolderCard key={f.id} folder={f} />
            ))}
          </div>
        </div>
      ) : null}

      {shared.length > 0 ? (
        <div className="space-y-2">
          <h2 className="text-sm font-medium text-muted-foreground">Compartilhadas comigo</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {shared.map((f) => (
              <FolderCard key={f.id} folder={f} />
            ))}
          </div>
        </div>
      ) : null}

      <FolderFormDialog open={creating} onOpenChange={setCreating} onSaved={(f) => navigate(`/pastas/${f.id}`)} />
    </section>
  )
}
