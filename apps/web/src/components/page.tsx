import { cn } from '@twincam/ui/lib/utils'
import type { ReactNode } from 'react'
import { AppPageHeader } from './app-page-header'

interface PageRootProps {
  children: ReactNode
  className?: string
}

interface PageHeaderProps {
  actions?: ReactNode
  className?: string
  description?: ReactNode
  title: ReactNode
}

interface PageBodyProps {
  children: ReactNode
  className?: string
}

interface PageFooterProps {
  children: ReactNode
  className?: string
}

function PageRoot({ children, className }: Readonly<PageRootProps>) {
  return <section className={cn('space-y-6', className)}>{children}</section>
}

function PageHeader({ actions, className, description, title }: Readonly<PageHeaderProps>) {
  return (
    <AppPageHeader
      actions={actions}
      className={cn('py-2 sm:px-4', className)}
      description={description}
      title={title}
    />
  )
}

function PageBody({ children, className }: Readonly<PageBodyProps>) {
  return <div className={cn('space-y-4', className)}>{children}</div>
}

function PageFooter({ children, className }: Readonly<PageFooterProps>) {
  return <footer className={cn(className)}>{children}</footer>
}

export const Page = Object.assign(PageRoot, {
  Body: PageBody,
  Footer: PageFooter,
  Header: PageHeader,
})
