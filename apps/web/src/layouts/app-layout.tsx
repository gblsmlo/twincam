import { SidebarInset, SidebarProvider } from '@twincam/ui/components/sidebar'
import type { CSSProperties, ReactNode } from 'react'

import { StudyStatusProvider } from '../libs/study-status'
import { AppContent } from './app-content'
import { AppHeader } from './app-header'
import { AppSidebar } from './app-sidebar'

interface AppLayoutProps {
  children: ReactNode
  environment: string
  organizationName?: string
  userName?: string
}

const sidebarInsetStyle = {
  '--header-height': 'calc(var(--spacing) * 12)',
  '--sidebar-width': 'calc(var(--spacing) * 72)',
} as CSSProperties

export function AppLayout({
  children,
  environment,
  organizationName,
  userName,
}: Readonly<AppLayoutProps>) {
  return (
    <StudyStatusProvider>
      <SidebarProvider className='' style={sidebarInsetStyle}>
        <AppSidebar organizationName={organizationName} userName={userName} />

        <SidebarInset className='overflow-hidden border border-border/60'>
          <AppHeader environment={environment} />
          <AppContent>{children}</AppContent>
        </SidebarInset>
      </SidebarProvider>
    </StudyStatusProvider>
  )
}
