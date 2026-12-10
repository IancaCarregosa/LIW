import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return (
    <main className="grid min-h-svh place-items-center p-4 text-center">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold">Página não encontrada</h1>
        <Link className="text-primary underline-offset-4 hover:underline" to="/">
          Voltar ao início
        </Link>
      </div>
    </main>
  )
}
