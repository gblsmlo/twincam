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
import { AppPageHeader } from '../../components/app-page-header'
import { deckColors } from './deck-colors'
import { createCollection } from './http/create-collection'
import { collectionsQueryKey } from './query-options'

const DECK_COLORS = Object.entries(deckColors).map(([id, color]) => ({ id, ...color }))

export function CreateDeckPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [selectedColorId, setSelectedColorId] = useState('gray')
  const selectedColor = deckColors[selectedColorId as keyof typeof deckColors]
  const [colorPickerOpen, setColorPickerOpen] = useState(false)
  const createDeckMutation = useMutation({
    mutationFn: createCollection,
    onSuccess: async (collection) => {
      await queryClient.invalidateQueries({ queryKey: collectionsQueryKey })
      await navigate({ to: '/new-deck-phrases', search: { collectionId: collection.id } })
    },
  })

  function saveDeck(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    createDeckMutation.mutate({
      color: selectedColorId as Collection['color'],
      description,
      name: name.trim(),
    })
  }

  return (
    <main className='mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 overflow-y-auto p-4 sm:p-6 lg:p-8'>
      <AppPageHeader
        actions={
          <Button
            disabled={!name.trim() || createDeckMutation.isPending}
            form='create-deck-form'
            type='submit'
          >
            {createDeckMutation.isPending ? 'Salvando…' : 'Salvar e adicionar frases'}
          </Button>
        }
        description='Crie um espaço para organizar suas frases e palavras.'
        title='Adicionar novo deck'
      />

      <form id='create-deck-form' onSubmit={saveDeck}>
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
                  <Label htmlFor='deck-name'>Nome do deck</Label>
                  <Input
                    aria-label='Título do deck'
                    className='[&_input]:text-lg [&_input]:font-medium'
                    id='deck-name'
                    onChange={(event) => setName(event.target.value)}
                    placeholder='Ex.: Inglês para viagens'
                    required
                    value={name}
                  />
                </div>
                <div className='space-y-1.5'>
                  <Label htmlFor='deck-description'>Descrição</Label>
                  <Textarea
                    aria-label='Descrição do deck'
                    className='min-h-24'
                    id='deck-description'
                    onChange={(event) => setDescription(event.target.value)}
                    placeholder='Descreva o objetivo deste deck'
                    value={description}
                  />
                </div>
              </div>
            </CardHeader>
            <CardFooter className='flex-col items-stretch gap-4 border-t px-5 py-4 sm:px-6'>
              <div className='flex items-center justify-between gap-4'>
                <div className='space-y-1'>
                  <Label htmlFor='deck-color'>Cor do deck</Label>
                  <p className='text-muted-foreground text-xs'>Escolha o tom do shape do card.</p>
                </div>
                <Popover onOpenChange={(open) => setColorPickerOpen(open)} open={colorPickerOpen}>
                  <PopoverTrigger
                    render={
                      <Button
                        aria-label='Escolher cor do deck'
                        className='min-w-40 justify-start'
                        id='deck-color'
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
                      <div
                        aria-label='Cores disponíveis'
                        className='grid grid-cols-5 gap-2'
                        role='listbox'
                      >
                        {DECK_COLORS.map((color) => {
                          const selected = selectedColorId === color.id
                          return (
                            <button
                              aria-label={color.name}
                              aria-selected={selected}
                              className={`size-10 rounded-xl border transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${selected ? 'ring-2 ring-primary ring-offset-2' : ''}`}
                              key={color.id}
                              onClick={() => {
                                setSelectedColorId(color.id)
                                setColorPickerOpen(false)
                              }}
                              role='option'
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
                      </div>
                    </div>
                  </PopoverPopup>
                </Popover>
              </div>
            </CardFooter>
          </Card>
        </div>
        {createDeckMutation.isError && (
          <p className='text-destructive text-sm' role='alert'>
            {createDeckMutation.error.message || 'Não foi possível salvar o deck. Tente novamente.'}
          </p>
        )}
      </form>
    </main>
  )
}
