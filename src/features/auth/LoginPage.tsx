import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import { authRepository } from '@/data/repositories/auth'
import { AuthLayout, FormMessage } from '@/features/auth/auth-layout'
import { loginSchema, type LoginValues } from '@/features/auth/schemas'

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [serverError, setServerError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) })

  const from = (location.state as { from?: string } | null)?.from ?? '/'

  async function onSubmit(values: LoginValues) {
    setServerError(null)
    try {
      await authRepository.signIn(values)
      navigate(from, { replace: true })
    } catch (e) {
      setServerError(e instanceof Error ? e.message : 'Erro inesperado.')
    }
  }

  return (
    <AuthLayout
      title="Entrar"
      description="Acesse suas pastas de estudo."
      footer={
        <>
          Não tem conta?{' '}
          <Link className="text-primary underline-offset-4 hover:underline" to="/cadastro">
            Criar conta
          </Link>
        </>
      }
    >
      <form className="grid gap-4" onSubmit={handleSubmit(onSubmit)} noValidate>
        <FormField id="email" label="E-mail" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <FormField id="password" label="Senha" type="password" autoComplete="current-password" error={errors.password?.message} {...register('password')} />
        {serverError ? <FormMessage>{serverError}</FormMessage> : null}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Entrando…' : 'Entrar'}
        </Button>
        <Link className="text-center text-sm text-muted-foreground underline-offset-4 hover:underline" to="/esqueci-senha">
          Esqueci minha senha
        </Link>
      </form>
    </AuthLayout>
  )
}
