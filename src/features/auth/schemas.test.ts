import { forgotPasswordSchema, loginSchema, resetPasswordSchema, signUpSchema } from '@/features/auth/schemas'

describe('schemas de autenticação', () => {
  it('login exige e-mail válido e senha', () => {
    expect(loginSchema.safeParse({ email: 'a@b.com', password: 'x' }).success).toBe(true)
    expect(loginSchema.safeParse({ email: 'invalido', password: 'x' }).success).toBe(false)
    expect(loginSchema.safeParse({ email: 'a@b.com', password: '' }).success).toBe(false)
  })

  it('cadastro exige nome e senha com 8+ caracteres', () => {
    expect(signUpSchema.safeParse({ name: 'Ana', email: 'a@b.com', password: '12345678' }).success).toBe(true)
    expect(signUpSchema.safeParse({ name: '  ', email: 'a@b.com', password: '12345678' }).success).toBe(false)
    expect(signUpSchema.safeParse({ name: 'Ana', email: 'a@b.com', password: '1234567' }).success).toBe(false)
  })

  it('recuperação exige e-mail válido', () => {
    expect(forgotPasswordSchema.safeParse({ email: 'a@b.com' }).success).toBe(true)
    expect(forgotPasswordSchema.safeParse({ email: '' }).success).toBe(false)
  })

  it('redefinição exige senhas iguais', () => {
    expect(resetPasswordSchema.safeParse({ password: '12345678', confirm: '12345678' }).success).toBe(true)
    const result = resetPasswordSchema.safeParse({ password: '12345678', confirm: '87654321' })
    expect(result.success).toBe(false)
  })
})
