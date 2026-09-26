import type { Collection } from '@twincam/core/collections'
import { ConfirmDialog } from '@twincam/patterns/confirm-dialog'

export function ArchiveCollectionDialog({
  collection,
  errorMessage,
  isArchiving,
  onConfirm,
  onOpenChange,
}: Readonly<{
  collection: Collection | null
  errorMessage?: string
  isArchiving: boolean
  onConfirm: () => void
  onOpenChange: (open: boolean) => void
}>) {
  return (
    <ConfirmDialog
      confirmLabel='Arquivar coleção'
      confirmingLabel='Arquivando…'
      description={`${collection?.name ?? 'Esta coleção'} e seus cartões sairão das listas ativas. O histórico de estudo será mantido.`}
      errorMessage={errorMessage}
      isConfirming={isArchiving}
      onConfirm={onConfirm}
      onOpenChange={onOpenChange}
      open={collection !== null}
      title='Arquivar coleção?'
    />
  )
}
