import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import { authRepository } from '@/data/repositories/auth'
import { useAuth } from '@/features/auth/auth-context'
import { AuthLayout, FormMessage } from '@/features/auth/auth-layout'
import { resetPasswordSchema, type ResetPasswordValues } from '@/features/auth/schemas'

export default function ResetPasswordPage() {
  const { session, loading } = useAuth()
  const navigate = useNavigate()
  const [serverError, setServerError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordValues>({ resolver: zodResolver(resetPasswordSchema) })

  async function onSubmit({ password }: ResetPasswordValues) {
    setServerError(null)
    try {
      await authRepository.updatePassword(password)
      navigate('/', { replace: true })
    } catch (e) {
      setServerError(e instanceof Error ? e.message : 'Erro inesperado.')
    }
  }

  if (loading) {
    return (
      <div role="status" className="grid min-h-svh place-items-center text-sm text-muted-foreground">
        Carregando…
      </div>
    )
  }

  if (!session) {
    return (
      <AuthLayout
        title="Link inválido ou expirado"
        description="Peça um novo link de redefinição de senha."
        footer={
          <Link className="text-primary underline-offset-4 hover:underline" to="/esqueci-senha">
            Pedir novo link
          </Link>
        }
      >
        <FormMessage>Não foi possível validar o link.</FormMessage>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="Nova senha" description="Escolha uma nova senha para sua conta.">
      <form className="grid gap-4" onSubmit={handleSubmit(onSubmit)} noValidate>
        <FormField id="password" label="Nova senha" type="password" autoComplete="new-password" error={errors.password?.message} {...register('password')} />
        <FormField id="confirm" label="Confirmar senha" type="password" autoComplete="new-password" error={errors.confirm?.message} {...register('confirm')} />
        {serverError ? <FormMessage>{serverError}</FormMessage> : null}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Salvando…' : 'Salvar nova senha'}
        </Button>
      </form>
    </AuthLayout>
  )
}
