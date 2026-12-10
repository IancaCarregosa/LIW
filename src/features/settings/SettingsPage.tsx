import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Monitor, Moon, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { useTheme, type Theme } from '@/app/theme'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { FormField } from '@/components/ui/form-field'
import { authRepository } from '@/data/repositories/auth'
import { profilesRepository } from '@/data/repositories/profiles'
import { useAuth } from '@/features/auth/auth-context'
import { FormMessage } from '@/features/auth/auth-layout'

const nameSchema = z.object({ name: z.string().trim().min(1, 'Informe seu nome.').max(80, 'Use até 80 caracteres.') })
type NameValues = z.infer<typeof nameSchema>

const THEMES: { value: Theme; label: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Claro', icon: Sun },
  { value: 'dark', label: 'Escuro', icon: Moon },
  { value: 'system', label: 'Sistema', icon: Monitor },
]

function AccountCard() {
  const { user } = useAuth()
  const userId = user?.id ?? ''
  const queryClient = useQueryClient()
  const [saved, setSaved] = useState(false)

  const profile = useQuery({
    queryKey: ['profile', userId],
    queryFn: () => profilesRepository.get(userId),
    enabled: userId !== '',
  })

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<NameValues>({ resolver: zodResolver(nameSchema), defaultValues: { name: '' } })

  useEffect(() => {
    if (profile.data) reset({ name: profile.data.name })
  }, [profile.data, reset])

  const save = useMutation({
    mutationFn: ({ name }: NameValues) => profilesRepository.updateName(userId, name),
    onSuccess: async () => {
      setSaved(true)
      await queryClient.invalidateQueries({ queryKey: ['profile', userId] })
    },
  })

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Conta</CardTitle>
        <CardDescription>{user?.email}</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="grid gap-4"
          noValidate
          onSubmit={handleSubmit((values) => {
            setSaved(false)
            save.mutate(values)
          })}
        >
          <FormField id="name" label="Nome" autoComplete="name" error={errors.name?.message} {...register('name')} />
          {save.isError ? <FormMessage>{save.error.message}</FormMessage> : null}
          {saved ? <FormMessage tone="success">Nome salvo.</FormMessage> : null}
          <Button type="submit" disabled={save.isPending || profile.isLoading} className="justify-self-start">
            {save.isPending ? 'Salvando…' : 'Salvar nome'}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

function ThemeCard() {
  const { theme, setTheme } = useTheme()
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Tema</CardTitle>
        <CardDescription>Escolha a aparência do app.</CardDescription>
      </CardHeader>
      <CardContent>
        <div role="radiogroup" aria-label="Tema" className="grid grid-cols-3 gap-2">
          {THEMES.map(({ value, label, icon: Icon }) => (
            <Button
              key={value}
              type="button"
              role="radio"
              aria-checked={theme === value}
              variant={theme === value ? 'default' : 'outline'}
              onClick={() => setTheme(value)}
            >
              <Icon aria-hidden="true" />
              {label}
            </Button>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

export default function SettingsPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const logout = useMutation({
    mutationFn: () => authRepository.signOut(),
    onSuccess: () => {
      queryClient.clear()
      navigate('/entrar', { replace: true })
    },
  })

  return (
    <section className="space-y-4 pt-4">
      <h1 className="text-2xl font-semibold">Configurações</h1>
      <AccountCard />
      <ThemeCard />
      <div className="space-y-2">
        <Button variant="outline" onClick={() => logout.mutate()} disabled={logout.isPending}>
          {logout.isPending ? 'Saindo…' : 'Sair'}
        </Button>
        {logout.isError ? <FormMessage>{logout.error.message}</FormMessage> : null}
      </div>
    </section>
  )
}
