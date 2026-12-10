export class RepositoryError extends Error {}

type DbError = { code?: string | undefined; message: string }

/** Converte erros do Postgres/PostgREST em mensagens para o usuário. */
export function toRepositoryError(error: DbError, fallback: string): RepositoryError {
  if (error.code === '42501' || error.message.includes('row-level security')) {
    return new RepositoryError('Você não tem permissão para esta ação.')
  }
  if (error.code === '23505') return new RepositoryError('Já existe um item com esse nome.')
  return new RepositoryError(fallback)
}
