import { z } from 'zod'

const email = z.string().trim().min(1, 'Informe o e-mail.').email('E-mail inválido.')
const password = z.string().min(8, 'A senha deve ter pelo menos 8 caracteres.')

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Informe a senha.'),
})

export const signUpSchema = z.object({
  name: z.string().trim().min(1, 'Informe seu nome.').max(80, 'Use até 80 caracteres.'),
  email,
  password,
})

export const forgotPasswordSchema = z.object({ email })

export const resetPasswordSchema = z
  .object({ password, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'As senhas não coincidem.' })

export type LoginValues = z.infer<typeof loginSchema>
export type SignUpValues = z.infer<typeof signUpSchema>
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>
