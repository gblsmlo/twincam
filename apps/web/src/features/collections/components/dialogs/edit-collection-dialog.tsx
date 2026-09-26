import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { Collection } from '@twincam/core/collections'
import { Dialog, DialogClose } from '@twincam/patterns/dialog'
import { Button } from '@twincam/ui/components/button'
import { Input } from '@twincam/ui/components/input'
import { Label } from '@twincam/ui/components/label'
import { Textarea } from '@twincam/ui/components/textarea'
import { type FormEvent, useState } from 'react'
import { collectionColorOptions } from '../../collection-colors'
import { updateCollection } from '../../http/update-collection'
import { collectionsQueryKey } from '../../query-options'
import { CollectionLanguageField } from '../forms/collection-language-field'

export function EditCollectionDialog({
  collection,
  onOpenChange,
}: Readonly<{
  collection: Collection
  onOpenChange: (open: boolean) => void
}>) {
  const queryClient = useQueryClient()
  const [name, setName] = useState(collection.name)
  const [description, setDescription] = useState(collection.description ?? '')
  const [color, setColor] = useState<Collection['color']>(collection.color)
  const [language, setLanguage] = useState<Collection['language']>(collection.language)
  const mutation = useMutation({
    mutationFn: () => updateCollection(collection.id, { color, description, language, name }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: collectionsQueryKey })
      onOpenChange(false)
    },
  })

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    mutation.mutate()
  }

  return (
    <Dialog
      description='Atualize as informações usadas na biblioteca e no estudo.'
      errorMessage={mutation.error?.message}
      footer={
        <>
          <DialogClose
            disabled={mutation.isPending}
            render={
              <Button disabled={mutation.isPending} type='button' variant='ghost'>
                Cancelar
              </Button>
            }
          />
          <Button
            disabled={mutation.isPending || !name.trim()}
            form='edit-collection-form'
            type='submit'
          >
            {mutation.isPending ? 'Salvando…' : 'Salvar alterações'}
          </Button>
        </>
      }
      onOpenChange={onOpenChange}
      open
      title='Editar coleção'
    >
      <form className='space-y-4' id='edit-collection-form' onSubmit={submit}>
        <div className='space-y-2'>
          <Label htmlFor='edit-collection-name'>Nome da coleção</Label>
          <Input
            autoFocus
            id='edit-collection-name'
            maxLength={80}
            onChange={(event) => setName(event.target.value)}
            required
            value={name}
          />
        </div>
        <div className='space-y-2'>
          <Label htmlFor='edit-collection-description'>Descrição</Label>
          <Textarea
            id='edit-collection-description'
            maxLength={280}
            onChange={(event) => setDescription(event.target.value)}
            value={description}
          />
        </div>
        <div className='space-y-2'>
          <Label htmlFor='edit-collection-color'>Cor da coleção</Label>
          <select
            className='flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm'
            id='edit-collection-color'
            onChange={(event) => setColor(event.target.value as Collection['color'])}
            value={color}
          >
            {Object.entries(collectionColorOptions).map(([value, option]) => (
              <option key={value} value={value}>
                {option.name}
              </option>
            ))}
          </select>
        </div>
        <CollectionLanguageField language={language} onLanguageChange={setLanguage} />
      </form>
    </Dialog>
  )
}
