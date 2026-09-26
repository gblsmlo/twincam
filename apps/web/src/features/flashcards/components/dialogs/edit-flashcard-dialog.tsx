import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { Flashcard } from '@twincam/core/collections'
import { Dialog, DialogClose } from '@twincam/patterns/dialog'
import { Button } from '@twincam/ui/components/button'
import { Input } from '@twincam/ui/components/input'
import { Label } from '@twincam/ui/components/label'
import { Textarea } from '@twincam/ui/components/textarea'
import { type FormEvent, useState } from 'react'
import { updateFlashcard } from '../../../collections/http/update-flashcard'
import { collectionsQueryKey } from '../../../collections/query-options'

export function EditFlashcardDialog({
  card,
  collectionId,
  onOpenChange,
}: Readonly<{
  card: Flashcard
  collectionId: string
  onOpenChange: (open: boolean) => void
}>) {
  const queryClient = useQueryClient()
  const [front, setFront] = useState(card.front)
  const [back, setBack] = useState(card.back)
  const [notes, setNotes] = useState(card.notes ?? '')
  const mutation = useMutation({
    mutationFn: () => updateFlashcard(collectionId, card.id, { back, notes, front }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: [...collectionsQueryKey, collectionId, 'flashcards'],
      })
      onOpenChange(false)
    },
  })

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    mutation.mutate()
  }

  return (
    <Dialog
      description='Atualize a frente, o verso ou as observações deste cartão.'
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
            disabled={mutation.isPending || !front.trim() || !back.trim()}
            form='edit-flashcard-form'
            type='submit'
          >
            {mutation.isPending ? 'Salvando…' : 'Salvar alterações'}
          </Button>
        </>
      }
      onOpenChange={onOpenChange}
      open
      title='Editar cartão'
    >
      <form className='space-y-4' id='edit-flashcard-form' onSubmit={submit}>
        <div className='space-y-2'>
          <Label htmlFor='edit-card-front'>Frente</Label>
          <Input
            autoFocus
            id='edit-card-front'
            maxLength={1000}
            onChange={(event) => setFront(event.target.value)}
            required
            value={front}
          />
        </div>
        <div className='space-y-2'>
          <Label htmlFor='edit-card-back'>Verso</Label>
          <Input
            id='edit-card-back'
            maxLength={1000}
            onChange={(event) => setBack(event.target.value)}
            required
            value={back}
          />
        </div>
        <div className='space-y-2'>
          <Label htmlFor='edit-card-notes'>Observações (opcional)</Label>
          <Textarea
            id='edit-card-notes'
            maxLength={2000}
            onChange={(event) => setNotes(event.target.value)}
            value={notes}
          />
        </div>
      </form>
    </Dialog>
  )
}
