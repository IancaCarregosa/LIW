import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ThemeProvider, useTheme } from '@/app/theme'

function Toggle() {
  const { theme, setTheme } = useTheme()
  return (
    <button onClick={() => setTheme('dark')}>
      tema: {theme}
    </button>
  )
}

describe('ThemeProvider', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.classList.remove('dark')
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
  })

  it('aplica a classe dark e persiste a escolha', async () => {
    render(
      <ThemeProvider>
        <Toggle />
      </ThemeProvider>,
    )
    expect(screen.getByRole('button')).toHaveTextContent('tema: system')
    await userEvent.click(screen.getByRole('button'))
    expect(document.documentElement).toHaveClass('dark')
    expect(localStorage.getItem('liw-theme')).toBe('dark')
  })
})
