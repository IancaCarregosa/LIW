import { supabase } from '@/data/supabase'

export type Profile = { id: string; name: string }

export const profilesRepository = {
  async get(userId: string): Promise<Profile | null> {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, name')
      .eq('id', userId)
      .maybeSingle()
    if (error) throw new Error('Não foi possível carregar o perfil.')
    return data
  },

  async updateName(userId: string, name: string): Promise<void> {
    const { error } = await supabase.from('profiles').update({ name }).eq('id', userId)
    if (error) throw new Error('Não foi possível salvar o nome.')
  },
}
