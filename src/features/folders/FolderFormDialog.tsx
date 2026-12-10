import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { Label } from '@/components/ui/label'
import { foldersRepository } from '@/data/repositories/folders'
import { FormMessage } from '@/features/auth/auth-layout'
import { DEFAULT_FOLDER_COLOR, FOLDER_COLORS } from '@/features/folders/colors'
import { keys } from '@/features/folders/queries'
import { LIMITS } from '@/domain/limits'
import type { Folder } from '@/domain/types'
import { useAuth } from '@/features/auth/auth-context'

const schema = z.object({
  name: z.string().trim().min(1, 'Informe o nome da pasta.').max(LIMITS.folderName, `Use até ${LIMITS.folderName} caracteres.`),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
})
type Values = z.infer<typeof schema>

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Se informada, edita a pasta; senão, cria uma nova. */
  folder?: Folder
  onSaved?: (folder: Pick<Folder, 'id'>) => void
}

function FolderForm({ folder, onDone, onSaved }: { folder: Folder | undefined; onDone: () => void; onSaved: Props['onSaved'] }) {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: folder?.name ?? '', color: folder?.color ?? DEFAULT_FOLDER_COLOR },
  })

  const save = useMutation({
    mutationFn: async (values: Values) => {
      if (folder) {
        await foldersRepository.update(folder.id, values)
        return { id: folder.id }
      }
      if (!user) throw new Error('Sessão expirada.')
      return foldersRepository.create(values, user.id)
    },
    onSuccess: async (saved) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.folders }),
        queryClient.invalidateQueries({ queryKey: keys.folder(saved.id) }),
      ])
      onDone()
      onSaved?.(saved)
    },
  })

  return (
    <form className="grid gap-4" noValidate onSubmit={handleSubmit((v) => save.mutate(v))}>
      <FormField id="folder-name" label="Nome" placeholder="Ex.: Biologia" error={errors.name?.message} {...register('name')} />
      <Controller
        control={control}
        name="color"
        render={({ field }) => (
          <fieldset className="grid gap-2">
            <Label asChild>
              <legend>Cor</legend>
            </Label>
            <div className="flex flex-wrap gap-2">
              {FOLDER_COLORS.map((c) => (
                <label key={c.value} className="relative cursor-pointer">
                  <input
                    type="radio"
                    name="folder-color"
                    value={c.value}
                    checked={field.value === c.value}
                    onChange={() => field.onChange(c.value)}
                    className="peer sr-only"
                  />
                  <span className="sr-only">{c.name}</span>
                  <span
                    aria-hidden="true"
                    style={{ backgroundColor: c.value }}
                    className="block size-9 rounded-full ring-offset-2 ring-offset-background peer-checked:ring-2 peer-checked:ring-foreground peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring"
                  />
                </label>
              ))}
            </div>
          </fieldset>
        )}
      />
      {save.isError ? <FormMessage>{save.error.message}</FormMessage> : null}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? 'Salvando…' : 'Salvar'}
        </Button>
      </DialogFooter>
    </form>
  )
}

export function FolderFormDialog({ open, onOpenChange, folder, onSaved }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{folder ? 'Editar pasta' : 'Nova pasta'}</DialogTitle>
          <DialogDescription>Uma pasta reúne os flashcards de uma matéria.</DialogDescription>
        </DialogHeader>
        <FolderForm folder={folder} onDone={() => onOpenChange(false)} onSaved={onSaved} />
      </DialogContent>
    </Dialog>
  )
}
