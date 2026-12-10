import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import { authRepository } from '@/data/repositories/auth'
import { AuthLayout, FormMessage } from '@/features/auth/auth-layout'
import { signUpSchema, type SignUpValues } from '@/features/auth/schemas'

export default function SignUpPage() {
  const navigate = useNavigate()
  const [serverError, setServerError] = useState<string | null>(null)
  const [confirmationSent, setConfirmationSent] = useState(false)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignUpValues>({ resolver: zodResolver(signUpSchema) })

  async function onSubmit(values: SignUpValues) {
    setServerError(null)
    try {
      const { needsEmailConfirmation } = await authRepository.signUp(values)
      if (needsEmailConfirmation) setConfirmationSent(true)
      else navigate('/', { replace: true })
    } catch (e) {
      setServerError(e instanceof Error ? e.message : 'Erro inesperado.')
    }
  }

  if (confirmationSent) {
    return (
      <AuthLayout
        title="Confirme seu e-mail"
        description="Enviamos um link de confirmação. Depois de confirmar, é só entrar."
        footer={
          <Link className="text-primary underline-offset-4 hover:underline" to="/entrar">
            Ir para o login
          </Link>
        }
      >
        <FormMessage tone="success">Verifique também a caixa de spam.</FormMessage>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      title="Criar conta"
      description="Comece a estudar com flashcards."
      footer={
        <>
          Já tem conta?{' '}
          <Link className="text-primary underline-offset-4 hover:underline" to="/entrar">
            Entrar
          </Link>
        </>
      }
    >
      <form className="grid gap-4" onSubmit={handleSubmit(onSubmit)} noValidate>
        <FormField id="name" label="Nome" autoComplete="name" error={errors.name?.message} {...register('name')} />
        <FormField id="email" label="E-mail" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <FormField id="password" label="Senha" type="password" autoComplete="new-password" error={errors.password?.message} {...register('password')} />
        {serverError ? <FormMessage>{serverError}</FormMessage> : null}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Criando…' : 'Criar conta'}
        </Button>
      </form>
    </AuthLayout>
  )
}
