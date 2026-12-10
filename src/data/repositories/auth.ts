import type { Session } from '@supabase/supabase-js'
import { supabase } from '@/data/supabase'

export class AuthError extends Error {}

const MESSAGES: Record<string, string> = {
  invalid_credentials: 'E-mail ou senha incorretos.',
  email_not_confirmed: 'Confirme seu e-mail antes de entrar.',
  user_already_exists: 'Já existe uma conta com este e-mail.',
  weak_password: 'A senha é fraca. Use pelo menos 8 caracteres.',
  over_email_send_rate_limit: 'Muitos e-mails enviados. Tente novamente em alguns minutos.',
  over_request_rate_limit: 'Muitas tentativas. Aguarde um pouco e tente de novo.',
  same_password: 'A nova senha deve ser diferente da atual.',
}

function fail(error: { code?: string | undefined; message: string } | null): void {
  if (!error) return
  const known = error.code ? MESSAGES[error.code] : undefined
  throw new AuthError(known ?? 'Não foi possível concluir a ação. Tente novamente.')
}

export const authRepository = {
  async getSession(): Promise<Session | null> {
    const { data, error } = await supabase.auth.getSession()
    fail(error)
    return data.session
  },

  onChange(callback: (event: string, session: Session | null) => void): () => void {
    const { data } = supabase.auth.onAuthStateChange(callback)
    return () => data.subscription.unsubscribe()
  },

  async signUp(input: { name: string; email: string; password: string }): Promise<{ needsEmailConfirmation: boolean }> {
    const { data, error } = await supabase.auth.signUp({
      email: input.email,
      password: input.password,
      options: {
        data: { name: input.name },
        emailRedirectTo: `${window.location.origin}/entrar`,
      },
    })
    fail(error)
    return { needsEmailConfirmation: data.session === null }
  },

  async signIn(input: { email: string; password: string }): Promise<void> {
    const { error } = await supabase.auth.signInWithPassword(input)
    fail(error)
  },

  async signOut(): Promise<void> {
    const { error } = await supabase.auth.signOut()
    fail(error)
  },

  async requestPasswordReset(email: string): Promise<void> {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/redefinir-senha`,
    })
    fail(error)
  },

  async updatePassword(password: string): Promise<void> {
    const { error } = await supabase.auth.updateUser({ password })
    fail(error)
  },
}
