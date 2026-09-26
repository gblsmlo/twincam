import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  type CreateCollectionRequest,
  createCollectionRequestSchema,
} from '@twincam/core/collections'
import { useForm } from 'react-hook-form'

import { createCollection } from '../http/create-collection'
import { collectionsQueryKey } from '../query-options'

export function useCreateCollectionForm() {
  const queryClient = useQueryClient()
  const form = useForm<CreateCollectionRequest>({
    defaultValues: { description: '', language: null, name: '' },
    resolver: zodResolver(createCollectionRequestSchema),
  })
  const mutation = useMutation({
    mutationFn: createCollection,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: collectionsQueryKey })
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
