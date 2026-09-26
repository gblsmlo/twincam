import type { Collection } from '@twincam/core/collections'
import { Label } from '@twincam/ui/components/label'
import { Switch } from '@twincam/ui/components/switch'
import { useId } from 'react'

/** Whether the collection teaches English, which turns on the analysis of its cards (Decision 027). */
export function CollectionLanguageField({
  language,
  onLanguageChange,
}: Readonly<{
  language: Collection['language']
  onLanguageChange: (language: Collection['language']) => void
}>) {
  const id = useId()
  const descriptionId = `${id}-description`

  return (
    <div className='flex items-center justify-between gap-4'>
      <div className='space-y-1'>
        <Label htmlFor={id}>Coleção de inglês</Label>
        <p className='text-muted-foreground text-xs' id={descriptionId}>
          O verso dos cartões mostra a pronúncia, a classe e o tempo verbal das palavras em inglês.
        </p>
      </div>
      <Switch
        aria-describedby={descriptionId}
        checked={language === 'en'}
        id={id}
        onCheckedChange={(checked) => onLanguageChange(checked ? 'en' : null)}
      />
    </div>
  )
}
