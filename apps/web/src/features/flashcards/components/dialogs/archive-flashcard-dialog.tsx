import type { Flashcard } from '@twincam/core/collections'
import { ConfirmDialog } from '@twincam/patterns/confirm-dialog'

export function ArchiveFlashcardDialog({
  card,
  errorMessage,
  isArchiving,
  onConfirm,
  onOpenChange,
}: Readonly<{
  card: Flashcard | null
  errorMessage?: string
  isArchiving: boolean
  onConfirm: () => void
  onOpenChange: (open: boolean) => void
}>) {
  return (
    <ConfirmDialog
      confirmLabel='Arquivar cartão'
      confirmingLabel='Arquivando…'
      description={`“${card?.front ?? 'Este cartão'}” sairá da coleção e de novas sessões. O histórico de estudo será mantido.`}
      errorMessage={errorMessage}
      isConfirming={isArchiving}
      onConfirm={onConfirm}
      onOpenChange={onOpenChange}
      open={card !== null}
      title='Arquivar cartão?'
    />
  )
}
