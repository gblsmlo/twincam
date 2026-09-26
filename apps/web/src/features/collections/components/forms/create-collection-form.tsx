import type { CreateCollectionRequest } from '@twincam/core/collections'
import { Button } from '@twincam/ui/components/button'
import { Input } from '@twincam/ui/components/input'
import { Label } from '@twincam/ui/components/label'
import { Textarea } from '@twincam/ui/components/textarea'
import { Controller, type UseFormReturn } from 'react-hook-form'

import { useCreateCollectionForm } from '../../hooks/use-create-collection-form'
import { CollectionLanguageField } from './collection-language-field'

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
    <form
      className='flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start'
      onSubmit={onSubmit}
    >
      <div className='flex-1 space-y-2'>
        <Label htmlFor='collection-name'>Nome da coleção</Label>
        <Input
          aria-describedby={form.formState.errors.name ? 'collection-name-error' : undefined}
          aria-invalid={Boolean(form.formState.errors.name)}
          id='collection-name'
          placeholder='Ex.: Harry Potter'
          {...form.register('name')}
        />
        {form.formState.errors.name && (
          <p className='text-destructive text-sm' id='collection-name-error' role='alert'>
            {form.formState.errors.name.message}
          </p>
        )}
      </div>
      <div className='flex-1 space-y-2'>
        <Label htmlFor='collection-description'>Descrição</Label>
        <Textarea
          aria-describedby={
            form.formState.errors.description ? 'collection-description-error' : undefined
          }
          aria-invalid={Boolean(form.formState.errors.description)}
          id='collection-description'
          placeholder='Descrição (opcional)'
          rows={1}
          {...form.register('description')}
        />
        {form.formState.errors.description && (
          <p className='text-destructive text-sm' id='collection-description-error' role='alert'>
            {form.formState.errors.description.message}
          </p>
        )}
      </div>
      <Button disabled={pending} type='submit'>
        {pending ? 'Criando…' : 'Criar coleção'}
      </Button>
      <div className='sm:basis-full'>
        <Controller
          control={form.control}
          name='language'
          render={({ field }) => (
            <CollectionLanguageField
              language={field.value ?? null}
              onLanguageChange={field.onChange}
            />
          )}
        />
      </div>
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
