import type { CardAnalysis, WordAnalysis } from '@twincam/core/language-analysis'
import { Badge } from '@twincam/ui/components/badge'
import { Button } from '@twincam/ui/components/button'
import { Skeleton } from '@twincam/ui/components/skeleton'
import { cn } from '@twincam/ui/lib/utils'
import { Lightbulb, RotateCw, Volume2 } from 'lucide-react'
import { useId, useState } from 'react'

const partOfSpeechLabel = {
  adjective: { label: 'adjetivo', variant: 'success' },
  adverb: { label: 'advérbio', variant: 'warning' },
  noun: { label: 'substantivo', variant: 'secondary' },
  other: { label: 'outra classe', variant: 'outline' },
  verb: { label: 'verbo', variant: 'info' },
} as const satisfies Record<
  WordAnalysis['partOfSpeech'],
  { label: string; variant: 'info' | 'outline' | 'secondary' | 'success' | 'warning' }
>

function WordDetail({ word }: Readonly<{ word: WordAnalysis }>) {
  const partOfSpeech = partOfSpeechLabel[word.partOfSpeech]

  return (
    <div className='space-y-3 rounded-xl border bg-muted/40 p-4' data-slot='word-detail'>
      <div className='flex flex-wrap items-baseline gap-x-3 gap-y-1'>
        <span className='font-semibold text-lg'>{word.form}</span>
        <span className='font-mono text-muted-foreground text-sm'>{word.ipa}</span>
        <Badge variant={partOfSpeech.variant}>{partOfSpeech.label}</Badge>
      </div>
      <dl className='grid gap-3 text-sm sm:grid-cols-[8rem_1fr]'>
        <dt className='text-muted-foreground'>Significado</dt>
        <dd>{word.meaning}</dd>
        <dt className='text-muted-foreground'>Soa como</dt>
        <dd className='font-medium tracking-wide'>{word.soundsLike}</dd>
        <dt className='text-muted-foreground'>Som da vogal</dt>
        <dd>{word.vowelSound}</dd>
        {word.tense && (
          <>
            <dt className='text-muted-foreground'>Tempo verbal</dt>
            <dd>
              <span className='font-medium'>{word.tense.name}</span> — {word.tense.explanation}
            </dd>
          </>
        )}
        {word.forms && (
          <>
            <dt className='text-muted-foreground'>Formas</dt>
            <dd className='font-mono'>{word.forms}</dd>
          </>
        )}
        {word.lemma !== word.form && (
          <>
            <dt className='text-muted-foreground'>Forma base</dt>
            <dd className='font-mono'>{word.lemma}</dd>
          </>
        )}
      </dl>
    </div>
  )
}

export type LanguageAnalysisProps = {
  analysis: CardAnalysis
  /** The card's English face, spoken by the listen button. */
  englishText: string | null
  onListen?: (text: string) => void
  onRetry?: () => void
  retrying?: boolean
}

/**
 * The linguistic analysis on the back of a language card (Decision 027):
 * pronunciation, word class, tense and forms of each word, written for a
 * Brazilian learning English.
 */
export function LanguageAnalysis({
  analysis,
  englishText,
  onListen,
  onRetry,
  retrying = false,
}: Readonly<LanguageAnalysisProps>) {
  const titleId = useId()
  const [selectedForm, setSelectedForm] = useState<string>()

  if (analysis.status === 'pending') {
    return (
      <div aria-busy='true' className='space-y-3 border-t pt-4'>
        <p className='text-muted-foreground text-sm' role='status'>
          Gerando a análise das palavras…
        </p>
        <Skeleton className='h-5 w-2/3' />
        <Skeleton className='h-24 w-full' />
      </div>
    )
  }

  if (analysis.status === 'failed') {
    return (
      <div className='flex items-center justify-between gap-3 border-t pt-4 text-sm'>
        <p className='text-muted-foreground'>Não foi possível gerar a análise agora.</p>
        <Button disabled={retrying || !onRetry} onClick={onRetry} size='sm' variant='outline'>
          <RotateCw /> {retrying ? 'Pedindo…' : 'Tentar de novo'}
        </Button>
      </div>
    )
  }

  // Neither face is English, or every word was a function word.
  if (!englishText || analysis.words.length === 0) return null

  const selected = analysis.words.find((word) => word.form === selectedForm) ?? analysis.words[0]

  return (
    <section aria-labelledby={titleId} className='space-y-4 border-t pt-4'>
      <div className='flex items-center justify-between gap-3'>
        <div className='min-w-0 space-y-0.5'>
          <h4
            className='font-medium text-[0.65rem] text-muted-foreground uppercase tracking-[0.12em]'
            id={titleId}
          >
            Pronúncia
          </h4>
          {analysis.ipa && <p className='font-mono text-sm'>{analysis.ipa}</p>}
        </div>
        {onListen && (
          <Button
            aria-label={`Ouvir "${englishText}"`}
            onClick={() => onListen(englishText)}
            size='icon-sm'
            variant='ghost'
          >
            <Volume2 />
          </Button>
        )}
      </div>

      {analysis.words.length > 1 && (
        <div className='flex flex-wrap gap-2'>
          {analysis.words.map((word) => (
            <Button
              aria-pressed={word === selected}
              className={cn(word === selected && 'border-primary')}
              key={word.form}
              onClick={() => setSelectedForm(word.form)}
              size='sm'
              variant='outline'
            >
              {word.form}
              <span className='text-muted-foreground text-xs'>
                {partOfSpeechLabel[word.partOfSpeech].label}
              </span>
            </Button>
          ))}
        </div>
      )}
      {selected && <WordDetail word={selected} />}

      {analysis.grammarTip && (
        <aside className='flex gap-3 rounded-xl bg-info/8 p-4 text-sm dark:bg-info/16'>
          <Lightbulb aria-hidden='true' className='mt-0.5 size-4 shrink-0 text-info-foreground' />
          <div className='space-y-1'>
            <p className='font-medium'>{analysis.grammarTip.title}</p>
            <p className='text-muted-foreground leading-relaxed'>{analysis.grammarTip.body}</p>
          </div>
        </aside>
      )}
    </section>
  )
}
