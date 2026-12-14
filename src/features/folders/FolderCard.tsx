import { Link } from 'react-router-dom'
import type { Folder } from '@/domain/types'

type Props = {
  folder: Folder
  /** Revisões pendentes (novas + vencidas). Omitido enquanto carrega. */
  reviewCount?: number | undefined
}

export function FolderCard({ folder, reviewCount }: Props) {
  return (
    <Link
      to={`/pastas/${folder.id}`}
      className="flex items-center gap-3 rounded-xl border bg-card p-4 text-card-foreground shadow-sm outline-none transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <span aria-hidden="true" className="size-10 shrink-0 rounded-lg" style={{ backgroundColor: folder.color }} />
      <span className="min-w-0 flex-1 truncate font-medium">{folder.name}</span>
      {reviewCount !== undefined && reviewCount > 0 ? (
        <span className="shrink-0 rounded-full bg-primary px-2.5 py-0.5 text-xs font-medium text-primary-foreground">
          {reviewCount} {reviewCount === 1 ? 'revisão' : 'revisões'}
        </span>
      ) : null}
    </Link>
  )
}