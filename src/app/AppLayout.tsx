import { Settings } from 'lucide-react'
import { Link, Outlet } from 'react-router-dom'

export function AppLayout() {
  return (
    <div className="mx-auto flex min-h-svh w-full max-w-3xl flex-col">
      <header className="flex items-center justify-between px-4 py-3">
        <Link to="/" className="text-lg font-bold tracking-tight">
          LIW
        </Link>
        <Link
          to="/configuracoes"
          aria-label="Configurações"
          className="grid size-10 place-items-center rounded-md outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <Settings className="size-5" aria-hidden="true" />
        </Link>
      </header>
      <main className="flex-1 px-4 pb-8">
        <Outlet />
      </main>
    </div>
  )
}
