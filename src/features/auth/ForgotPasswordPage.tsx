import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import { authRepository } from '@/data/repositories/auth'
import { AuthLayout, FormMessage } from '@/features/auth/auth-layout'
import { forgotPasswordSchema, type ForgotPasswordValues } from '@/features/auth/schemas'

export default function ForgotPasswordPage() {
  const [serverError, setServerError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordValues>({ resolver: zodResolver(forgotPasswordSchema) })

  async function onSubmit({ email }: ForgotPasswordValues) {
    setServerError(null)
    try {
      await authRepository.requestPasswordReset(email)
      setSent(true)
    } catch (e) {
      setServerError(e instanceof Error ? e.message : 'Erro inesperado.')
    }
  }

  return (
    <AuthLayout
      title="Recuperar senha"
      description="Informe seu e-mail para receber o link de redefinição."
      footer={
        <Link className="text-primary underline-offset-4 hover:underline" to="/entrar">
          Voltar ao login
        </Link>
      }
    >
      {sent ? (
        <FormMessage tone="success">
          Se existir uma conta com esse e-mail, você receberá o link em instantes.
        </FormMessage>
      ) : (
        <form className="grid gap-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          <FormField id="email" label="E-mail" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
          {serverError ? <FormMessage>{serverError}</FormMessage> : null}
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Enviando…' : 'Enviar link'}
          </Button>
        </form>
      )}
    </AuthLayout>
  )
}
