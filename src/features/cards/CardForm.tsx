import { zodResolver } from '@hookform/resolvers/zod'
import { Plus, Trash2 } from 'lucide-react'
import { useId } from 'react'
import { useFieldArray, useForm } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect } from '@/components/ui/native-select'
import { TextAreaField } from '@/components/ui/text-field'
import { FormMessage } from '@/features/auth/auth-layout'
import { cardFormSchema, contentFromValues, newOption, type CardFormValues } from '@/features/cards/form-schema'
import { LIMITS } from '@/domain/limits'
import { CARD_TYPE_LABELS, type CardContent, type CardType, type Subject } from '@/domain/types'
import { cn } from '@/lib/utils'

export type SubmitMode = 'back' | 'another'

type Props = {
  subjects: Pick<Subject, 'id' | 'name'>[]
  defaultValues: CardFormValues
  /** Na edição o tipo não pode mudar. */
  lockType: boolean
  pending: boolean
  error: string | null
  allowCreateAnother: boolean
  onSubmit: (content: CardContent, subjectId: string, mode: SubmitMode) => void
}

const TYPES: CardType[] = ['true_false', 'multiple_choice', 'written']

export function CardForm({ subjects, defaultValues, lockType, pending, error, allowCreateAnother, onSubmit }: Props) {
  const uid = useId()
  const {
    register,
    control,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<CardFormValues>({ resolver: zodResolver(cardFormSchema), defaultValues })

  const { fields, append, remove } = useFieldArray({ control, name: 'options' })
  const type = watch('type')

  function submit(mode: SubmitMode) {
    return handleSubmit((values) => {
      onSubmit(contentFromValues(values), values.subjectId, mode)
    })
  }

  return (
    <form className="grid gap-5" noValidate onSubmit={(e) => void submit('back')(e)}>
      {lockType ? (
        <p className="text-sm text-muted-foreground">
          Tipo: <span className="font-medium text-foreground">{CARD_TYPE_LABELS[type]}</span>
        </p>
      ) : (
        <fieldset className="grid gap-2">
          <legend className="text-sm font-medium">Tipo de pergunta</legend>
          <div className="grid grid-cols-3 gap-2">
            {TYPES.map((t) => (
              <label key={t} className="relative">
                <input type="radio" value={t} className="peer sr-only" {...register('type')} />
                <span
                  className={cn(
                    'flex h-12 cursor-pointer items-center justify-center rounded-md border px-2 text-center text-sm leading-tight transition-colors',
                    'peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground',
                    'peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring/50',
                  )}
                >
                  {CARD_TYPE_LABELS[t]}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div className="grid gap-2">
        <Label htmlFor={`${uid}-subject`}>Assunto</Label>
        <NativeSelect
          id={`${uid}-subject`}
          aria-invalid={errors.subjectId ? true : undefined}
          aria-describedby={errors.subjectId ? `${uid}-subject-error` : undefined}
          {...register('subjectId')}
        >
          <option value="">Selecione…</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </NativeSelect>
        {errors.subjectId ? (
          <p id={`${uid}-subject-error`} role="alert" className="text-sm text-destructive">
            {errors.subjectId.message}
          </p>
        ) : null}
      </div>

      <TextAreaField id={`${uid}-prompt`} label="Enunciado" rows={3} error={errors.prompt?.message} {...register('prompt')} />

      {type === 'true_false' ? (
        <fieldset className="grid gap-2">
          <legend className="text-sm font-medium">Resposta correta</legend>
          <div className="grid grid-cols-2 gap-2">
            {(['true', 'false'] as const).map((v) => (
              <label key={v} className="relative">
                <input type="radio" value={v} className="peer sr-only" {...register('tfCorrect')} />
                <span className="flex h-11 cursor-pointer items-center justify-center rounded-md border text-sm transition-colors peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring/50">
                  {v === 'true' ? 'Certo' : 'Errado'}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}

      {type === 'multiple_choice' ? (
        <fieldset className="grid gap-3">
          <legend className="text-sm font-medium">Alternativas (marque as corretas)</legend>
          {fields.map((field, i) => {
            const textError = errors.options?.[i]?.text?.message
            return (
              <div key={field.id} className="grid gap-1">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    aria-label={`Alternativa ${i + 1} é correta`}
                    className="size-5 shrink-0 accent-[var(--primary)]"
                    {...register(`options.${i}.correct`)}
                  />
                  <Input
                    aria-label={`Texto da alternativa ${i + 1}`}
                    aria-invalid={textError ? true : undefined}
                    placeholder={`Alternativa ${i + 1}`}
                    {...register(`options.${i}.text`)}
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label={`Remover alternativa ${i + 1}`}
                    disabled={fields.length <= LIMITS.optionsMin}
                    onClick={() => remove(i)}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
                {textError ? (
                  <p role="alert" className="pl-7 text-sm text-destructive">
                    {textError}
                  </p>
                ) : null}
              </div>
            )
          })}
          {errors.options?.root?.message ? (
            <p role="alert" className="text-sm text-destructive">
              {errors.options.root.message}
            </p>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="justify-self-start"
            disabled={fields.length >= LIMITS.optionsMax}
            onClick={() => append(newOption())}
          >
            <Plus aria-hidden="true" />
            Adicionar alternativa
          </Button>
        </fieldset>
      ) : null}

      {type === 'written' ? (
        <TextAreaField
          id={`${uid}-answer`}
          label="Gabarito"
          rows={4}
          hint="Você vai comparar sua resposta digitada com este texto durante o estudo."
          error={errors.answerText?.message}
          {...register('answerText')}
        />
      ) : null}

      <TextAreaField
        id={`${uid}-explanation`}
        label="Explicação (opcional)"
        rows={2}
        error={errors.explanation?.message}
        {...register('explanation')}
      />

      {error ? <FormMessage>{error}</FormMessage> : null}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {allowCreateAnother ? (
          <Button type="button" variant="outline" disabled={pending} onClick={(e) => void submit('another')(e)}>
            Salvar e criar outra
          </Button>
        ) : null}
        <Button type="submit" disabled={pending}>
          {pending ? 'Salvando…' : 'Salvar'}
        </Button>
      </div>
    </form>
  )
}
