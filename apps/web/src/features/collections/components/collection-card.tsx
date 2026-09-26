import { Link } from '@tanstack/react-router'
import type { Collection } from '@twincam/core/collections'
import { Button } from '@twincam/ui/components/button'
import { Menu, MenuItem, MenuPopup, MenuTrigger } from '@twincam/ui/components/menu'
import { cn } from '@twincam/ui/lib/utils'
import { Archive, BookOpen, Clock, EllipsisVertical, Layers, Pencil, Target } from 'lucide-react'
import { useId } from 'react'

import { collectionColorOptions } from '../collection-colors'
import { formatAccuracy, formatFlashcardCount, formatLastStudied } from '../collection-stats-format'

interface CollectionCardProps {
  /** Share of correct answers in this collection, 0–100; `null` before the first answer. */
  accuracy: number | null
  collection: Collection
  /** Active cards in the collection; archived cards are not counted. */
  flashcardCount: number
  /** Most recent answer in this collection; `null` when it was never studied. */
  lastStudiedAt: string | null
  /** Reference date for "last studied". Stories pin it; the app uses the current time. */
  now?: Date
  /** Shows "Arquivar" in the card's actions menu. */
  onArchive?: () => void
  /** Shows "Editar" in the card's actions menu. */
  onEdit?: () => void
}

export function CollectionCard({
  accuracy,
  collection,
  flashcardCount,
  lastStudiedAt,
  now = new Date(),
  onArchive,
  onEdit,
}: Readonly<CollectionCardProps>) {
  const titleId = useId()
  const palette = collectionColorOptions[collection.color]
  const hasActions = Boolean(onEdit || onArchive)

  return (
    // The link covers the whole card so the menu can sit above it: interactive
    // content nested in a link is invalid HTML.
    <article
      aria-labelledby={titleId}
      className='group relative flex flex-col rounded-2xl border bg-card text-card-foreground shadow-sm transition-shadow duration-200 hover:shadow-lg motion-reduce:transition-none has-[[data-slot=collection-open]:focus-visible]:shadow-lg'
      data-slot='collection-card'
    >
      <div className={cn('flex flex-1 flex-col gap-3 p-5', hasActions && 'pe-12')}>
        <div
          className='flex size-11 items-center justify-center rounded-xl border'
          style={{ backgroundColor: `${palette.background}80`, borderColor: palette.border }}
        >
          <BookOpen aria-hidden='true' className='size-5 text-foreground' />
        </div>
        <div className='space-y-1'>
          <h3 className='font-semibold text-lg tracking-tight' id={titleId}>
            {collection.name}
          </h3>
          <p className='line-clamp-2 text-muted-foreground text-sm'>
            {collection.description || 'Sem descrição'}
          </p>
        </div>
      </div>
      <footer
        className='flex items-center justify-between gap-3 border-t px-5 py-3 text-sm'
        data-slot='collection-card-footer'
      >
        <div className='flex min-w-0 items-center gap-4 text-muted-foreground'>
          <span className='inline-flex items-center gap-1.5 whitespace-nowrap'>
            <Layers aria-hidden='true' className='size-4' />
            {formatFlashcardCount(flashcardCount)}
          </span>
          <span className='inline-flex min-w-0 items-center gap-1.5'>
            <Clock aria-hidden='true' className='size-4 shrink-0' />
            <span className='truncate'>{formatLastStudied(lastStudiedAt, now)}</span>
          </span>
        </div>
        <span
          className={cn(
            'inline-flex shrink-0 items-center gap-1.5 font-medium',
            accuracy === null ? 'text-muted-foreground' : 'text-foreground',
          )}
        >
          <Target aria-hidden='true' className='size-4 text-primary' />
          {formatAccuracy(accuracy)}
          {accuracy !== null && <span className='sr-only'> de acerto</span>}
        </span>
      </footer>
      <Link
        aria-label={`Abrir coleção ${collection.name}`}
        className='absolute inset-0 rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4'
        data-slot='collection-open'
        search={{ collectionId: collection.id }}
        to='/flashcards'
      />
      {hasActions && (
        <Menu>
          <MenuTrigger
            render={
              <Button
                aria-label={`Ações da coleção ${collection.name}`}
                className='absolute end-3 top-3'
                size='icon-sm'
                variant='ghost'
              />
            }
          >
            <EllipsisVertical />
          </MenuTrigger>
          <MenuPopup align='end'>
            {onEdit && (
              <MenuItem onClick={onEdit}>
                <Pencil /> Editar
              </MenuItem>
            )}
            {onArchive && (
              <MenuItem onClick={onArchive} variant='destructive'>
                <Archive /> Arquivar
              </MenuItem>
            )}
          </MenuPopup>
        </Menu>
      )}
    </article>
  )
}
