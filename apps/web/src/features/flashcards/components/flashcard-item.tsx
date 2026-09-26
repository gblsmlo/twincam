import type { Collection, Flashcard } from '@twincam/core/collections'
import { Button } from '@twincam/ui/components/button'
import { Menu, MenuItem, MenuPopup, MenuTrigger } from '@twincam/ui/components/menu'
import { cn } from '@twincam/ui/lib/utils'
import { Archive, BookOpen, EllipsisVertical, Pencil } from 'lucide-react'
import { type ReactNode, type Ref, useId } from 'react'

import { collectionColorOptions } from '../../collections/collection-colors'

export type FlashcardItemSize = 'default' | 'compact'
export type FlashcardItemFace = 'both' | 'front' | 'back'
export type FlashcardItemAppearance = 'stacked' | 'flat' | 'outline'

interface FlashcardItemProps {
  /** `stacked` draws the collection-colored sheet behind the card; `outline` borders the card in that color; `flat` draws neither. */
  appearance?: FlashcardItemAppearance
  card: Pick<Flashcard, 'back' | 'front' | 'notes'>
  /** Extra content of the back face, between the answer and the notes. Hidden with the back and in `compact`. Stays under the study button when `onStudy` is set, so it should not be interactive there. */
  children?: ReactNode
  /** Name of the collection the card belongs to, shown above the question. Hidden while unknown and in `compact`. */
  collectionName?: string
  /** Collection color used by the `stacked` sheet and the `outline` border. */
  color?: Collection['color']
  /** Blocks studying while a session is being created. The actions menu stays available. */
  disabled?: boolean
  /** Which side of the card is visible. Notes belong to the back. */
  face?: FlashcardItemFace
  /** Level of the question heading, to fit the page outline. */
  headingLevel?: 2 | 3
  /** Shows "Arquivar" in the card's actions menu. */
  onArchive?: () => void
  /** Shows "Editar" in the card's actions menu. */
  onEdit?: () => void
  /** Makes the whole card a button that starts studying from it. Without it the card is static. */
  onStudy?: () => void
  /** Lets the page move focus to the card, which then announces its question. */
  ref?: Ref<HTMLElement>
  /** `compact` drops the header and notes and clamps the text, for dense lists. */
  size?: FlashcardItemSize
}

export function FlashcardItem({
  appearance = 'stacked',
  card,
  children,
  collectionName,
  color = 'gray',
  disabled = false,
  face = 'both',
  headingLevel = 3,
  onArchive,
  onEdit,
  onStudy,
  ref,
  size = 'default',
}: Readonly<FlashcardItemProps>) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3'
  const interactive = Boolean(onStudy)
  const titleId = useId()
  const compact = size === 'compact'
  const showFront = face !== 'back'
  const showBack = face !== 'front'
  const showNotes = showBack && !compact && Boolean(card.notes)
  const hasActions = Boolean(onEdit || onArchive)
  const palette = collectionColorOptions[color]

  return (
    // The study button covers the whole card so the menu can sit above it:
    // a button nested in a button is invalid HTML.
    <article
      aria-labelledby={titleId}
      className={cn(
        'group relative block w-full rounded-[1.5rem] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 data-disabled:opacity-60',
        appearance === 'stacked' && 'pb-4',
      )}
      data-appearance={appearance}
      data-disabled={disabled ? '' : undefined}
      data-face={face}
      data-size={size}
      data-slot='flashcard-item'
      ref={ref}
      tabIndex={ref ? -1 : undefined}
    >
      {appearance === 'stacked' && (
        <span
          aria-hidden='true'
          className={cn(
            'absolute inset-x-2 inset-y-2 translate-y-1 transition-transform duration-300 ease-out motion-reduce:transition-none',
            interactive &&
              'motion-safe:group-hover:translate-y-3 motion-safe:group-has-[[data-slot=flashcard-study]:focus-visible]:translate-y-3',
            compact ? 'rounded-2xl' : 'rounded-[1.5rem]',
          )}
          style={{ backgroundColor: palette.background }}
        />
      )}
      <div
        className={cn(
          'relative flex flex-col overflow-hidden rounded-[1.5rem] border bg-card text-card-foreground shadow-sm transition-shadow duration-200 motion-reduce:transition-none',
          interactive &&
            'group-hover:shadow-lg group-has-[[data-slot=flashcard-study]:focus-visible]:shadow-lg',
          appearance === 'outline' ? 'border-2' : 'border-border/70',
          compact ? 'rounded-2xl' : 'min-h-60',
        )}
        style={appearance === 'outline' ? { borderColor: palette.border } : undefined}
      >
        <div
          className={cn(
            'flex flex-col',
            compact ? 'gap-1 px-4 py-3' : 'gap-4 px-5 pt-5 pb-3 sm:px-6',
            hasActions && 'pe-12',
          )}
        >
          {!compact && collectionName && (
            <span className='inline-flex min-w-0 items-center gap-2 font-medium text-muted-foreground text-xs uppercase tracking-wide'>
              <BookOpen aria-hidden='true' className='size-4 shrink-0 text-primary' />
              <span className='truncate'>{collectionName}</span>
            </span>
          )}
          <div className={compact ? 'space-y-0.5' : 'space-y-2'}>
            <Heading
              className={cn(
                'font-semibold tracking-tight',
                compact ? 'line-clamp-2 text-base' : 'text-xl',
                !showFront && 'sr-only',
              )}
              id={titleId}
            >
              {card.front}
            </Heading>
            {showBack && (
              <p
                className={cn(
                  'text-muted-foreground',
                  compact ? 'line-clamp-2 text-sm' : 'leading-relaxed',
                  !showFront && !compact && 'font-semibold text-foreground text-xl',
                )}
              >
                {card.back}
              </p>
            )}
          </div>
        </div>
        {showBack && !compact && children && (
          <div className='px-5 pb-5 sm:px-6' data-slot='flashcard-details'>
            {children}
          </div>
        )}
        {showNotes && (
          <div className='mt-auto px-5 pb-5 sm:px-6'>
            <div className='border-t pt-4'>
              <span className='mb-1 block font-medium text-[0.65rem] text-muted-foreground uppercase tracking-[0.12em]'>
                Observações
              </span>
              <p className='text-sm leading-relaxed'>{card.notes}</p>
            </div>
          </div>
        )}
      </div>
      {onStudy && (
        <button
          aria-label={`Estudar ${card.front}`}
          className={cn(
            'absolute inset-x-0 top-0 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 disabled:cursor-wait',
            compact ? 'rounded-2xl' : 'rounded-[1.5rem]',
            appearance === 'stacked' ? 'bottom-4' : 'bottom-0',
          )}
          data-slot='flashcard-study'
          disabled={disabled}
          onClick={onStudy}
          type='button'
        />
      )}
      {hasActions && (
        <Menu>
          <MenuTrigger
            render={
              <Button
                aria-label={`Ações do cartão ${card.front}`}
                className={cn('absolute end-2', compact ? 'top-2' : 'top-3')}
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
