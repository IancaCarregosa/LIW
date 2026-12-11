import { lazy, Suspense } from 'react'
import { createBrowserRouter } from 'react-router-dom'
import { AppLayout } from '@/app/AppLayout'
import NotFoundPage from '@/app/NotFoundPage'
import { PublicOnly, RequireAuth } from '@/features/auth/route-guards'

const LoginPage = lazy(() => import('@/features/auth/LoginPage'))
const SignUpPage = lazy(() => import('@/features/auth/SignUpPage'))
const ForgotPasswordPage = lazy(() => import('@/features/auth/ForgotPasswordPage'))
const ResetPasswordPage = lazy(() => import('@/features/auth/ResetPasswordPage'))
const HomePage = lazy(() => import('@/features/folders/HomePage'))
const SettingsPage = lazy(() => import('@/features/settings/SettingsPage'))
const FolderPage = lazy(() => import('@/features/folders/FolderPage'))
const CardFormPage = lazy(() => import('@/features/cards/CardFormPage'))
const ImportPage = lazy(() => import('@/features/import/ImportPage'))
const StudyPage = lazy(() => import('@/features/study/StudyPage'))

function Loading() {
  return (
    <div role="status" className="grid min-h-svh place-items-center text-sm text-muted-foreground">
      Carregando…
    </div>
  )
}

function Lazy({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<Loading />}>{children}</Suspense>
}

export const router = createBrowserRouter([
  {
    element: <PublicOnly />,
    children: [
      { path: '/entrar', element: <Lazy><LoginPage /></Lazy> },
      { path: '/cadastro', element: <Lazy><SignUpPage /></Lazy> },
      { path: '/esqueci-senha', element: <Lazy><ForgotPasswordPage /></Lazy> },
    ],
  },
  // Fora do PublicOnly: o link de recuperação cria uma sessão temporária.
  { path: '/redefinir-senha', element: <Lazy><ResetPasswordPage /></Lazy> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: '/', element: <Lazy><HomePage /></Lazy> },
          { path: '/pastas/:folderId', element: <Lazy><FolderPage /></Lazy> },
          { path: '/pastas/:folderId/perguntas/nova', element: <Lazy><CardFormPage /></Lazy> },
          { path: '/pastas/:folderId/perguntas/:cardId/editar', element: <Lazy><CardFormPage /></Lazy> },
          { path: '/pastas/:folderId/estudar', element: <Lazy><StudyPage /></Lazy> },
          { path: '/pastas/:folderId/importar', element: <Lazy><ImportPage /></Lazy> },
          { path: '/configuracoes', element: <Lazy><SettingsPage /></Lazy> },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
])