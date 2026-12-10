import { Link } from 'react-router-dom'
import type { Folder } from '@/domain/types'

export function FolderCard({ folder }: { folder: Folder }) {
  return (
    <Link
      to={`/pastas/${folder.id}`}
      className="flex items-center gap-3 rounded-xl border bg-card p-4 text-card-foreground shadow-sm outline-none transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <span aria-hidden="true" className="size-10 shrink-0 rounded-lg" style={{ backgroundColor: folder.color }} />
      <span className="min-w-0 flex-1 truncate font-medium">{folder.name}</span>
    </Link>
  )
}
