import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  type CreateFlashcardRequest,
  createFlashcardRequestSchema,
} from '@twincam/core/collections'
import { useForm } from 'react-hook-form'

import { createFlashcard } from '../http/create-flashcard'
import { collectionsQueryKey } from '../query-options'

export function useCreateFlashcardForm(collectionId: string) {
  const queryClient = useQueryClient()
  const form = useForm<CreateFlashcardRequest>({
    defaultValues: { english: '', example: '', portuguese: '' },
    resolver: zodResolver(createFlashcardRequestSchema),
  })
  const mutation = useMutation({
    mutationFn: (values: CreateFlashcardRequest) => createFlashcard(collectionId, values),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: [...collectionsQueryKey, collectionId, 'flashcards'],
      })
      form.reset()
    },
  })

  return {
    form,
    onSubmit: form.handleSubmit((values) => mutation.mutateAsync(values).then(() => undefined)),
    pending: mutation.isPending,
    requestError: mutation.error,
  }
}
