import { useAuth } from '@/features/auth/auth-context'

// Placeholder da Fase 1. A tela real (pastas e revisões do dia) entra na Fase 2.
export default function HomePage() {
  const { user } = useAuth()
  const name = (user?.user_metadata as { name?: string } | undefined)?.name
  return (
    <section className="space-y-2 pt-4">
      <h1 className="text-2xl font-semibold">{name ? `Olá, ${name}` : 'Início'}</h1>
      <p className="text-muted-foreground">Suas pastas de estudo vão aparecer aqui.</p>
    </section>
  )
}
