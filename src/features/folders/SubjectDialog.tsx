import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { subjectsRepository } from '@/data/repositories/subjects'
import { FormMessage } from '@/features/auth/auth-layout'
import { keys } from '@/features/folders/queries'
import { LIMITS } from '@/domain/limits'
import type { Subject } from '@/domain/types'

const schema = z.object({
  name: z.string().trim().min(1, 'Informe o nome do assunto.').max(LIMITS.subjectName, `Use até ${LIMITS.subjectName} caracteres.`),
})
type Values = z.infer<typeof schema>

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  folderId: string
  /** Se informado, renomeia; senão, cria. */
  subject?: Subject
}

function SubjectForm({ folderId, subject, onDone }: { folderId: string; subject: Subject | undefined; onDone: () => void }) {
  const queryClient = useQueryClient()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { name: subject?.name ?? '' } })

  const save = useMutation({
    mutationFn: async ({ name }: Values) => {
      if (subject) await subjectsRepository.rename(subject.id, name)
      else await subjectsRepository.create(folderId, name)
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: keys.subjects(folderId) })
      onDone()
    },
  })

  return (
    <form className="grid gap-4" noValidate onSubmit={handleSubmit((v) => save.mutate(v))}>
      <FormField id="subject-name" label="Nome" placeholder="Ex.: Citologia" error={errors.name?.message} {...register('name')} />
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

export function SubjectDialog({ open, onOpenChange, folderId, subject }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{subject ? 'Renomear assunto' : 'Novo assunto'}</DialogTitle>
          <DialogDescription>Um assunto é um tema dentro da pasta.</DialogDescription>
        </DialogHeader>
        <SubjectForm folderId={folderId} subject={subject} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}
