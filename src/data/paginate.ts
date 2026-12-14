import { toRepositoryError } from '@/data/errors'

type Page = PromiseLike<{ data: unknown[] | null; error: { code?: string | undefined; message: string } | null }>

const PAGE_SIZE = 1000 // limite padrão de linhas por resposta do PostgREST

/** Busca todas as linhas de uma consulta paginando com `range`. A consulta deve ter ordenação estável. */
export async function fetchAll(page: (from: number, to: number) => Page, fallbackMessage: string): Promise<unknown[]> {
  const rows: unknown[] = []
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await page(from, from + PAGE_SIZE - 1)
    if (error) throw toRepositoryError(error, fallbackMessage)
    const batch = data ?? []
    rows.push(...batch)
    if (batch.length < PAGE_SIZE) return rows
  }
}