import type { CreateCollectionRequest } from '@twincam/core/collections'
import { Button } from '@twincam/ui/components/button'
import { Input } from '@twincam/ui/components/input'
import { Textarea } from '@twincam/ui/components/textarea'
import type { UseFormReturn } from 'react-hook-form'

import { useCreateCollectionForm } from '../../hooks/use-create-collection-form'

export function CreateCollectionFormFields({
  form,
  onSubmit,
  pending,
}: Readonly<{
  form: UseFormReturn<CreateCollectionRequest>
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void
  pending: boolean
}>) {
  return (
    <form className='flex flex-col gap-3 sm:flex-row sm:items-start' onSubmit={onSubmit}>
      <div className='flex-1 space-y-2'>
        <Input
          aria-label='Nome da coleção'
          placeholder='Ex.: Inglês para entrevistas'
          {...form.register('name')}
        />
        {form.formState.errors.name && (
          <p className='text-destructive text-sm' role='alert'>
            {form.formState.errors.name.message}
          </p>
        )}
      </div>
      <div className='flex-1 space-y-2'>
        <Textarea
          aria-label='Descrição da coleção'
          placeholder='Descrição (opcional)'
          rows={1}
          {...form.register('description')}
        />
        {form.formState.errors.description && (
          <p className='text-destructive text-sm' role='alert'>
            {form.formState.errors.description.message}
          </p>
        )}
      </div>
      <Button disabled={pending} type='submit'>
        {pending ? 'Criando…' : 'Criar coleção'}
      </Button>
    </form>
  )
}

export function CreateCollectionForm() {
  const { form, onSubmit, pending, requestError } = useCreateCollectionForm()

  return (
    <div className='space-y-3'>
      <CreateCollectionFormFields form={form} onSubmit={onSubmit} pending={pending} />
      {requestError && (
        <p className='text-destructive text-sm' role='alert'>
          {requestError.message}
        </p>
      )}
    </div>
  )
}
