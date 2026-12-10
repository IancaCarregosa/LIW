import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/features/auth/auth-context'

function FullScreenLoading() {
  return (
    <div role="status" className="grid min-h-svh place-items-center text-sm text-muted-foreground">
      Carregando…
    </div>
  )
}

export function RequireAuth() {
  const { session, loading } = useAuth()
  const location = useLocation()
  if (loading) return <FullScreenLoading />
  if (!session) return <Navigate to="/entrar" replace state={{ from: location.pathname + location.search }} />
  return <Outlet />
}

export function PublicOnly() {
  const { session, loading } = useAuth()
  if (loading) return <FullScreenLoading />
  if (session) return <Navigate to="/" replace />
  return <Outlet />
}
