import { useCreateFlashcardForm } from '@features/collections'
import type { CreateFlashcardRequest } from '@twincam/core/collections'
import { Button } from '@twincam/ui/components/button'
import { Input } from '@twincam/ui/components/input'
import { Label } from '@twincam/ui/components/label'
import { Textarea } from '@twincam/ui/components/textarea'
import type { UseFormReturn } from 'react-hook-form'

export function CreateFlashcardFormFields({
  form,
  onSubmit,
  pending,
}: Readonly<{
  form: UseFormReturn<CreateFlashcardRequest>
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void
  pending: boolean
}>) {
  return (
    <form className='grid gap-3 sm:grid-cols-2' onSubmit={onSubmit}>
      <div className='space-y-2'>
        <Label htmlFor='flashcard-front'>Frente</Label>
        <Input
          aria-describedby={form.formState.errors.front ? 'flashcard-front-error' : undefined}
          aria-invalid={Boolean(form.formState.errors.front)}
          id='flashcard-front'
          placeholder='Pergunta, termo ou desafio'
          {...form.register('front')}
        />
        {form.formState.errors.front && (
          <p className='text-destructive text-sm' id='flashcard-front-error' role='alert'>
            {form.formState.errors.front.message}
          </p>
        )}
      </div>
      <div className='space-y-2'>
        <Label htmlFor='flashcard-back'>Verso</Label>
        <Input
          aria-describedby={form.formState.errors.back ? 'flashcard-back-error' : undefined}
          aria-invalid={Boolean(form.formState.errors.back)}
          id='flashcard-back'
          placeholder='Resposta ou explicação'
          {...form.register('back')}
        />
        {form.formState.errors.back && (
          <p className='text-destructive text-sm' id='flashcard-back-error' role='alert'>
            {form.formState.errors.back.message}
          </p>
        )}
      </div>
      <div className='space-y-2 sm:col-span-2'>
        <Label htmlFor='flashcard-notes'>Observações (opcional)</Label>
        <Textarea
          aria-describedby={form.formState.errors.notes ? 'flashcard-notes-error' : undefined}
          aria-invalid={Boolean(form.formState.errors.notes)}
          id='flashcard-notes'
          placeholder='Contexto ou lembrete adicional'
          {...form.register('notes')}
        />
        {form.formState.errors.notes && (
          <p className='text-destructive text-sm' id='flashcard-notes-error' role='alert'>
            {form.formState.errors.notes.message}
          </p>
        )}
      </div>
      <Button className='sm:col-span-2 sm:justify-self-end' disabled={pending} type='submit'>
        {pending ? 'Salvando…' : 'Adicionar cartão'}
      </Button>
    </form>
  )
}

export function CreateFlashcardForm({ collectionId }: Readonly<{ collectionId: string }>) {
  const { form, onSubmit, pending, requestError } = useCreateFlashcardForm(collectionId)
  return (
    <div className='space-y-3'>
      <CreateFlashcardFormFields form={form} onSubmit={onSubmit} pending={pending} />
      {requestError && (
        <p className='text-destructive text-sm' role='alert'>
          {requestError.message}
        </p>
      )}
    </div>
  )
}
