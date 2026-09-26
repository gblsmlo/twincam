import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import type { Collection } from '@twincam/core/collections'
import { Button } from '@twincam/ui/components/button'
import { Card, CardFooter, CardHeader } from '@twincam/ui/components/card'
import { Input } from '@twincam/ui/components/input'
import { Label } from '@twincam/ui/components/label'
import {
  Popover,
  PopoverDescription,
  PopoverPopup,
  PopoverTitle,
  PopoverTrigger,
} from '@twincam/ui/components/popover'
import { Textarea } from '@twincam/ui/components/textarea'
import { type FormEvent, useState } from 'react'
import { AppPageLayout } from '../../layouts/app-page-layout'
import { collectionColorOptions } from './collection-colors'
import { CollectionLanguageField } from './components/forms/collection-language-field'
import { createCollection } from './http/create-collection'
import { collectionsQueryKey } from './query-options'

const COLLECTION_COLORS = Object.entries(collectionColorOptions).map(([id, color]) => ({
  id,
  ...color,
}))

export function CreateCollectionPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [name, setName] = useState('')
  const [nameError, setNameError] = useState<string>()
  const [description, setDescription] = useState('')
  const [selectedColorId, setSelectedColorId] = useState('gray')
  const [language, setLanguage] = useState<Collection['language']>(null)
  const selectedColor =
    collectionColorOptions[selectedColorId as keyof typeof collectionColorOptions]
  const [colorPickerOpen, setColorPickerOpen] = useState(false)
  const createCollectionMutation = useMutation({
    mutationFn: createCollection,
    onSuccess: async (collection) => {
      await queryClient.invalidateQueries({ queryKey: collectionsQueryKey })
      await navigate({ to: '/new-collection-cards', search: { collectionId: collection.id } })
    },
  })

  function saveCollection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!name.trim()) {
      setNameError('Informe um nome para a coleção.')
      return
    }
    setNameError(undefined)
    createCollectionMutation.mutate({
      color: selectedColorId as Collection['color'],
      description,
      language,
      name: name.trim(),
    })
  }

  return (
    <AppPageLayout
      actions={
        <Button
          disabled={!name.trim() || createCollectionMutation.isPending}
          form='create-collection-form'
          type='submit'
        >
          {createCollectionMutation.isPending ? 'Salvando…' : 'Salvar e adicionar cartões'}
        </Button>
      }
      description='Crie um assunto para reunir cartões de estudo relacionados.'
      title='Nova coleção'
    >
      <form id='create-collection-form' onSubmit={saveCollection}>
        <div className='relative block w-full rounded-[1.5rem] pb-4'>
          <div
            aria-hidden='true'
            className='absolute inset-x-2 inset-y-2 translate-y-2 rounded-[1.5rem] border'
            style={{
              backgroundColor: selectedColor.background,
              borderColor: selectedColor.border,
            }}
          />
          <Card className='relative flex min-h-64 flex-col overflow-hidden rounded-[1.5rem] border-border/70 bg-card shadow-sm'>
            <CardHeader className='gap-3 px-5 pb-3 pt-5 sm:px-6'>
              <div className='space-y-3'>
                <div className='space-y-1.5'>
                  <Label htmlFor='collection-name'>Nome da coleção</Label>
                  <Input
                    aria-describedby={nameError ? 'collection-name-error' : undefined}
                    aria-invalid={Boolean(nameError)}
                    className='[&_input]:text-lg [&_input]:font-medium'
                    id='collection-name'
                    onChange={(event) => {
                      setName(event.target.value)
                      if (event.target.value.trim()) setNameError(undefined)
                    }}
                    placeholder='Ex.: Harry Potter'
                    required
                    value={name}
                  />
                  {nameError && (
                    <p className='text-destructive text-sm' id='collection-name-error' role='alert'>
                      {nameError}
                    </p>
                  )}
                </div>
                <div className='space-y-1.5'>
                  <Label htmlFor='collection-description'>Descrição</Label>
                  <Textarea
                    className='min-h-24'
                    id='collection-description'
                    onChange={(event) => setDescription(event.target.value)}
                    placeholder='Descreva o assunto desta coleção'
                    value={description}
                  />
                </div>
              </div>
            </CardHeader>
            <CardFooter className='flex-col items-stretch gap-4 border-t px-5 py-4 sm:px-6'>
              <CollectionLanguageField language={language} onLanguageChange={setLanguage} />
              <div className='flex items-center justify-between gap-4'>
                <div className='space-y-1'>
                  <Label htmlFor='collection-color'>Cor da coleção</Label>
                  <p className='text-muted-foreground text-xs'>Escolha o tom do shape do card.</p>
                </div>
                <Popover onOpenChange={(open) => setColorPickerOpen(open)} open={colorPickerOpen}>
                  <PopoverTrigger
                    render={
                      <Button
                        aria-label='Escolher cor da coleção'
                        className='min-w-40 justify-start'
                        id='collection-color'
                        type='button'
                        variant='outline'
                      />
                    }
                  >
                    <span
                      aria-hidden='true'
                      className='size-4 shrink-0 rounded-full border'
                      style={{
                        backgroundColor: selectedColor.background,
                        borderColor: selectedColor.border,
                      }}
                    />
                    {selectedColor.name}
                  </PopoverTrigger>
                  <PopoverPopup align='end' className='w-80'>
                    <div className='space-y-4'>
                      <div className='space-y-1'>
                        <PopoverTitle>Escolha uma cor</PopoverTitle>
                        <PopoverDescription>
                          A cor aparece no shape atrás do card.
                        </PopoverDescription>
                      </div>
                      <fieldset className='grid grid-cols-5 gap-2'>
                        <legend className='sr-only'>Cores disponíveis</legend>
                        {COLLECTION_COLORS.map((color) => {
                          const selected = selectedColorId === color.id
                          return (
                            <button
                              aria-label={color.name}
                              aria-pressed={selected}
                              className={`size-10 rounded-xl border transition-transform motion-reduce:transition-none motion-safe:hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${selected ? 'ring-2 ring-primary ring-offset-2' : ''}`}
                              key={color.id}
                              onClick={() => {
                                setSelectedColorId(color.id)
                                setColorPickerOpen(false)
                              }}
                              style={{
                                backgroundColor: color.background,
                                borderColor: color.border,
                              }}
                              type='button'
                            >
                              <span className='sr-only'>{color.name}</span>
                            </button>
                          )
                        })}
                      </fieldset>
                    </div>
                  </PopoverPopup>
                </Popover>
              </div>
            </CardFooter>
          </Card>
        </div>
        {createCollectionMutation.isError && (
          <p className='text-destructive text-sm' role='alert'>
            {createCollectionMutation.error.message ||
              'Não foi possível salvar a coleção. Tente novamente.'}
          </p>
        )}
      </form>
    </AppPageLayout>
  )
}
