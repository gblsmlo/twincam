import { cn } from '@twincam/ui/lib/utils'
import type { ReactNode } from 'react'

import { AppPageHeader } from '../components/app-page-header'

const WIDTH_CLASSES = {
  narrow: 'max-w-3xl',
  wide: 'max-w-6xl',
} as const

interface AppPageLayoutProps {
  /** Page actions, aligned to the end of the header. Ignored without `title`. */
  actions?: ReactNode
  children: ReactNode
  className?: string
  /** Supporting line under the title. Ignored without `title`. */
  description?: ReactNode
  /** Page heading. Without it the page draws its own header inside `children`. */
  title?: ReactNode
  /** `wide` for grids and lists, `narrow` for a single reading column or form. */
  width?: keyof typeof WIDTH_CLASSES
}

export function AppPageLayout({
  actions,
  children,
  className,
  description,
  title,
  width = 'wide',
}: Readonly<AppPageLayoutProps>) {
  return (
    // `AppContent` clips its overflow, so the page is the scroll container.
    <main
      className={cn(
        'mx-auto flex w-full flex-1 flex-col gap-6 overflow-y-auto p-4 sm:p-6 lg:p-8',
        WIDTH_CLASSES[width],
        className,
      )}
      data-slot='app-page-layout'
    >
      {title ? <AppPageHeader actions={actions} description={description} title={title} /> : null}
      {children}
    </main>
  )
}
