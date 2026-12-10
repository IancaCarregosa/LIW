import { useMutation, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, ArrowLeft, Check, Copy } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { importRepository } from '@/data/repositories/import'
import { useAuth } from '@/features/auth/auth-context'
import { keys, useCards, useFolder, useSubjects } from '@/features/folders/queries'
import { buildImportPrompt } from '@/features/import/prompt'
import { parseImport, toImportPayload, type ImportResult } from '@/domain/import'
import { LIMITS } from '@/domain/limits'
import { canImportCards } from '@/domain/permissions'
import { CARD_TYPE_LABELS } from '@/domain/types'
import { cn } from '@/lib/utils'

type DuplicateMode = 'skip' | 'include'

function Message({ title, text, folderId }: { title: string; text: string; folderId: string }) {
  return (
    <section className="space-y-2 pt-4">
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="text-sm text-muted-foreground">{text}</p>
      <Link className="text-primary underline-offset-4 hover:underline" to={`/pastas/${folderId}`}>
        Voltar à pasta
      </Link>
    </section>
  )
}

export default function ImportPage() {
  const { folderId = '' } = useParams()
  const { user } = useAuth()
  const userId = user?.id ?? ''
  const queryClient = useQueryClient()

  const folder = useFolder(folderId, userId)
  const subjects = useSubjects(folderId)
  const cards = useCards(folderId)

  const [rawText, setRawText] = useState('')
  const [result, setResult] = useState<ImportResult | null>(null)
  const [duplicateMode, setDuplicateMode] = useState<DuplicateMode>('skip')
  const [copied, setCopied] = useState<'yes' | 'failed' | null>(null)
  const [imported, setImported] = useState<number | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const role = folder.data?.role
  const canCreateSubjects = role?.isOwner ?? false
  const subjectList = useMemo(() => subjects.data ?? [], [subjects.data])
  const prompt = useMemo(
    () => buildImportPrompt({ subjectNames: subjectList.map((s) => s.name), canCreateSubjects }),
    [subjectList, canCreateSubjects],
  )

  const run = useMutation({
    mutationFn: (items: Record<string, unknown>[]) => importRepository.importCards(folderId, items),
    onSuccess: async (count) => {
      setImported(count)
      setRawText('')
      setResult(null)
      if (fileInput.current) fileInput.current.value = ''
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.cards(folderId) }),
        queryClient.invalidateQueries({ queryKey: keys.subjects(folderId) }),
      ])
    },
  })

  if (folder.isLoading || subjects.isLoading || cards.isLoading) {
    return <p role="status" className="pt-4 text-sm text-muted-foreground">Carregando…</p>
  }
  if (!folder.data || !role) {
    return <Message folderId={folderId} title="Pasta não encontrada" text="Ela não existe ou você não tem acesso." />
  }
  if (!canImportCards(role)) {
    return <Message folderId={folderId} title="Sem permissão" text="Você não pode importar perguntas nesta pasta." />
  }
  if (!canCreateSubjects && subjectList.length === 0) {
    return (
      <Message
        folderId={folderId}
        title="Importação indisponível"
        text="O dono ainda não criou assuntos nesta pasta. Convidados só importam para assuntos existentes."
      />
    )
  }

  function analyze(text: string) {
    setImported(null)
    run.reset()
    setResult(
      parseImport(text, {
        subjects: subjectList,
        canCreateSubjects,
        existingPrompts: (cards.data ?? []).map((c) => ({ subjectId: c.subjectId, prompt: c.prompt })),
      }),
    )
  }

  async function onFile(file: File | undefined) {
    if (!file) return
    if (file.size > LIMITS.importMaxBytes) {
      setRawText('')
      setResult({ ok: false, fatal: 'O arquivo excede o limite de 1 MB.' })
      return
    }
    const text = await file.text()
    setRawText(text)
    analyze(text)
  }

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(prompt)
      setCopied('yes')
    } catch {
      setCopied('failed')
    }
  }

  const items = result?.ok ? result.items : []
  const errors = result?.ok ? result.errors : []
  const duplicates = items.filter((i) => i.isDuplicate)
  const toImport = duplicateMode === 'skip' ? items.filter((i) => !i.isDuplicate) : items
  const canConfirm = result?.ok === true && errors.length === 0 && toImport.length > 0 && !run.isPending

  return (
    <section className="space-y-4 pt-2">
      <Link to={`/pastas/${folderId}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden="true" />
        Voltar à pasta
      </Link>
      <h1 className="text-2xl font-semibold">Importar perguntas</h1>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">1. Copie o prompt</CardTitle>
          <CardDescription>
            Cole na IA de sua preferência (Gemini, ChatGPT…) junto com seu material de estudo, por exemplo um PDF.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          <Textarea
            readOnly
            aria-label="Prompt para a IA"
            value={prompt}
            rows={8}
            className="font-mono text-xs"
            onFocus={(e) => e.currentTarget.select()}
          />
          <div className="flex items-center gap-3">
            <Button type="button" variant="outline" onClick={() => void copyPrompt()}>
              {copied === 'yes' ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
              Copiar prompt
            </Button>
            <span role="status" className="text-sm text-muted-foreground">
              {copied === 'yes' ? 'Copiado!' : copied === 'failed' ? 'Não foi possível copiar. Selecione o texto e copie.' : ''}
            </span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">2. Envie o resultado</CardTitle>
          <CardDescription>
            Envie o arquivo .json (até 1 MB, {LIMITS.importMaxCards} perguntas) ou cole o texto devolvido pela IA.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            aria-label="Arquivo JSON"
            className="block w-full text-sm file:mr-3 file:rounded-md file:border file:bg-background file:px-3 file:py-2 file:text-sm"
            onChange={(e) => void onFile(e.target.files?.[0])}
          />
          <Textarea
            aria-label="Texto JSON"
            placeholder='Ou cole aqui o JSON: { "version": 1, "cards": [ … ] }'
            rows={6}
            className="font-mono text-xs"
            value={rawText}
            onChange={(e) => {
              setRawText(e.target.value)
              setResult(null)
              setImported(null)
            }}
          />
          <Button type="button" className="justify-self-start" disabled={rawText.trim() === ''} onClick={() => analyze(rawText)}>
            Analisar
          </Button>
        </CardContent>
      </Card>

      {imported !== null ? (
        <p role="status" className="rounded-xl border bg-card p-4 text-sm">
          {imported} {imported === 1 ? 'pergunta importada' : 'perguntas importadas'} com sucesso.{' '}
          <Link className="text-primary underline-offset-4 hover:underline" to={`/pastas/${folderId}`}>
            Ver na pasta
          </Link>
        </p>
      ) : null}

      {result && !result.ok ? (
        <p role="alert" className="rounded-xl border border-destructive/50 p-4 text-sm text-destructive">
          {result.fatal}
        </p>
      ) : null}

      {result?.ok ? (
        <Card aria-label="Prévia da importação">
          <CardHeader>
            <CardTitle className="text-lg">3. Prévia</CardTitle>
            <CardDescription>
              {items.length} {items.length === 1 ? 'pergunta válida' : 'perguntas válidas'}
              {errors.length > 0 ? ` · ${errors.length} com erro` : ''}
              {duplicates.length > 0 ? ` · ${duplicates.length} duplicada${duplicates.length === 1 ? '' : 's'}` : ''}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            {errors.length > 0 ? (
              <div role="alert" className="grid gap-2 rounded-lg border border-destructive/50 p-3 text-sm">
                <p className="font-medium text-destructive">
                  Corrija o arquivo e envie de novo. Nada é importado enquanto houver erros.
                </p>
                <ul className="list-disc space-y-1 pl-5">
                  {errors.map((e) => (
                    <li key={e.index}>
                      <span className="font-medium">Item {e.index}:</span> {e.message}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {result.newSubjects.length > 0 && errors.length === 0 ? (
              <p className="text-sm">
                <span className="font-medium">Assuntos que serão criados:</span> {result.newSubjects.join(', ')}
              </p>
            ) : null}

            {duplicates.length > 0 ? (
              <fieldset className="grid gap-2 rounded-lg border p-3 text-sm">
                <legend className="flex items-center gap-1 px-1 font-medium">
                  <AlertTriangle className="size-4" aria-hidden="true" />
                  Possíveis duplicatas
                </legend>
                <p className="text-muted-foreground">
                  Estas perguntas têm enunciado idêntico a outra do mesmo assunto (itens{' '}
                  {duplicates.map((d) => d.index).join(', ')}).
                </p>
                {(
                  [
                    ['skip', 'Ignorar as duplicadas'],
                    ['include', 'Importar mesmo assim'],
                  ] as const
                ).map(([value, label]) => (
                  <label key={value} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="duplicate-mode"
                      checked={duplicateMode === value}
                      onChange={() => setDuplicateMode(value)}
                      className="size-4 accent-[var(--primary)]"
                    />
                    {label}
                  </label>
                ))}
              </fieldset>
            ) : null}

            {items.length > 0 ? (
              <details className="rounded-lg border">
                <summary className="cursor-pointer px-3 py-2 text-sm font-medium">Ver perguntas ({items.length})</summary>
                <ul className="divide-y text-sm">
                  {items.map((i) => (
                    <li key={i.index} className={cn('px-3 py-2', i.isDuplicate && duplicateMode === 'skip' && 'opacity-50')}>
                      <p className="text-xs text-muted-foreground">
                        {i.index}. {CARD_TYPE_LABELS[i.content.type]} · {i.subject}
                        {i.subjectIsNew ? ' (novo)' : ''}
                        {i.isDuplicate ? ' · duplicada' : ''}
                      </p>
                      <p className="line-clamp-2 break-words">{i.content.prompt}</p>
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}

            {run.isError ? (
              <p role="alert" className="text-sm text-destructive">
                {run.error.message}
              </p>
            ) : null}

            <Button
              type="button"
              size="lg"
              disabled={!canConfirm}
              onClick={() => run.mutate(toImportPayload(toImport))}
            >
              {run.isPending
                ? 'Importando…'
                : `Importar ${toImport.length} ${toImport.length === 1 ? 'pergunta' : 'perguntas'}`}
            </Button>
          </CardContent>
        </Card>
      ) : null}
    </section>
  )
}
