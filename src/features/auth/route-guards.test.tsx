import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AuthContext, type AuthContextValue } from '@/features/auth/auth-context'
import { PublicOnly, RequireAuth } from '@/features/auth/route-guards'

function renderAt(path: string, value: AuthContextValue) {
  return render(
    <AuthContext.Provider value={value}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route element={<PublicOnly />}>
            <Route path="/entrar" element={<p>login</p>} />
          </Route>
          <Route element={<RequireAuth />}>
            <Route path="/" element={<p>home</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

const fakeSession = { user: { id: 'u1' } } as unknown as NonNullable<AuthContextValue['session']>
const loggedOut: AuthContextValue = { session: null, user: null, loading: false }
const loggedIn: AuthContextValue = { session: fakeSession, user: fakeSession.user, loading: false }

describe('guardas de rota', () => {
  it('redireciona visitante para o login', () => {
    renderAt('/', loggedOut)
    expect(screen.getByText('login')).toBeInTheDocument()
  })

  it('permite usuário autenticado na área logada', () => {
    renderAt('/', loggedIn)
    expect(screen.getByText('home')).toBeInTheDocument()
  })

  it('redireciona usuário autenticado para fora do login', () => {
    renderAt('/entrar', loggedIn)
    expect(screen.getByText('home')).toBeInTheDocument()
  })

  it('mostra carregando enquanto a sessão é verificada', () => {
    renderAt('/', { session: null, user: null, loading: true })
    expect(screen.getByRole('status')).toHaveTextContent('Carregando')
  })
})
