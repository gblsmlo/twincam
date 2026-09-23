import { cn } from '@twincam/ui/lib/utils'
import type { ReactNode } from 'react'

interface AppPageHeaderProps {
  actions?: ReactNode
  className?: string
  description?: ReactNode
  title: ReactNode
}

export function AppPageHeader({
  actions,
  className,
  description,
  title,
}: Readonly<AppPageHeaderProps>) {
  return (
    <header
      className={cn('flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between', className)}
    >
      <div className='min-w-0 space-y-1'>
        <h1 className='font-semibold text-xl tracking-tight'>{title}</h1>
        {description ? (
          <p className='max-w-2xl text-base text-muted-foreground'>{description}</p>
        ) : null}
      </div>
      {actions ? (
        <div className='flex flex-wrap items-center justify-end gap-2 sm:ml-auto'>{actions}</div>
      ) : null}
    </header>
  )
}
