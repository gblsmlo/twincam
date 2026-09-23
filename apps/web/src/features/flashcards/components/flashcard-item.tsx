import type { Collection, Flashcard } from '@twincam/core/collections'
import { Languages } from 'lucide-react'

const PAPER_COLORS: Record<Collection['color'], string> = {
  gray: '#e5e7eb',
  lavender: '#dcd7ff',
  periwinkle: '#d8dcff',
  blue: '#d9e4ff',
  sky: '#d9efff',
  mint: '#d7eee9',
  green: '#d8f0e3',
  lime: '#e6f4cf',
  yellow: '#f8e5aa',
  sand: '#ffe9b8',
  peach: '#ffe2d7',
  coral: '#ffd8d8',
  pink: '#ffd9ee',
  rose: '#f5d6e8',
  violet: '#e8dbff',
  purple: '#e3d8ff',
  teal: '#d8e9e8',
  steel: '#dbe8f4',
  beige: '#f0e3d5',
  stone: '#e2e2e2',
}

export function FlashcardItem({
  card,
  color = 'gray',
  disabled = false,
  onStudy,
}: Readonly<{
  card: Flashcard
  color?: Collection['color']
  disabled?: boolean
  onStudy: () => void
}>) {
  return (
    <button
      aria-label={`Estudar ${card.portuguese}`}
      className='group relative block w-full cursor-pointer pb-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 disabled:cursor-wait disabled:opacity-60'
      disabled={disabled}
      onClick={onStudy}
      type='button'
    >
      <span
        aria-hidden='true'
        className='absolute inset-x-2 inset-y-2 translate-y-1 rounded-[1.5rem] transition-transform duration-300 ease-out group-hover:translate-y-3 group-focus-visible:translate-y-3'
        style={{ backgroundColor: PAPER_COLORS[color] }}
      />
      <span className='relative flex min-h-60 flex-col overflow-hidden rounded-[1.5rem] border border-border/70 bg-card text-card-foreground shadow-sm transition-shadow duration-200 group-hover:shadow-lg group-focus-visible:shadow-lg'>
        <span className='flex flex-col gap-4 px-5 pb-3 pt-5 sm:px-6'>
          <span className='flex items-center justify-between gap-3'>
            <span className='inline-flex items-center gap-2 font-medium text-muted-foreground text-xs uppercase tracking-wide'>
              <Languages aria-hidden='true' className='size-4 text-primary' />
              Flashcard
            </span>
            <span className='shrink-0 rounded-md border bg-background px-2.5 py-1 font-medium text-[0.65rem] text-primary uppercase tracking-wide'>
              Português · Inglês
            </span>
          </span>
          <span className='space-y-2'>
            <span className='block font-semibold text-xl tracking-tight'>{card.portuguese}</span>
            <span className='block text-muted-foreground leading-relaxed'>{card.english}</span>
          </span>
        </span>
        {card.example && (
          <span className='mt-auto px-5 pb-5 sm:px-6'>
            <span className='block border-t pt-4'>
              <span className='mb-1 block font-medium text-[0.65rem] text-muted-foreground uppercase tracking-[0.12em]'>
                Exemplo
              </span>
              <span className='block text-sm leading-relaxed'>{card.example}</span>
            </span>
          </span>
        )}
      </span>
    </button>
  )
}
