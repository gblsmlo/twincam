import { useCreateFlashcardForm } from '@features/collections'
import type { CreateFlashcardRequest } from '@twincam/core/collections'
import { Button } from '@twincam/ui/components/button'
import { Input } from '@twincam/ui/components/input'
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
        <Input
          aria-label='Frente em português'
          placeholder='Frente em português'
          {...form.register('portuguese')}
        />
        {form.formState.errors.portuguese && (
          <p className='text-destructive text-sm' role='alert'>
            {form.formState.errors.portuguese.message}
          </p>
        )}
      </div>
      <div className='space-y-2'>
        <Input
          aria-label='Verso em inglês'
          placeholder='Verso em inglês'
          {...form.register('english')}
        />
        {form.formState.errors.english && (
          <p className='text-destructive text-sm' role='alert'>
            {form.formState.errors.english.message}
          </p>
        )}
      </div>
      <div className='space-y-2 sm:col-span-2'>
        <Textarea
          aria-label='Exemplo opcional'
          placeholder='Exemplo (opcional)'
          {...form.register('example')}
        />
        {form.formState.errors.example && (
          <p className='text-destructive text-sm' role='alert'>
            {form.formState.errors.example.message}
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
