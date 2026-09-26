import { Link, useRouter, useRouterState } from '@tanstack/react-router'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@twincam/ui/components/breadcrumb'
import { Button } from '@twincam/ui/components/button'
import { Input } from '@twincam/ui/components/input'
import { Separator } from '@twincam/ui/components/separator'
import { SidebarTrigger } from '@twincam/ui/components/sidebar'
import { ArrowLeft, ArrowRight, Bell, Search } from 'lucide-react'
import { type FormEvent, useEffect, useRef, useState } from 'react'

import { useStudyStatus } from '../libs/study-status'

const TOP_LEVEL_BREADCRUMBS = [
  { label: 'Dashboard', path: '/dashboard' },
  { label: 'Coleções', path: '/collections' },
  { label: 'Notificações', path: '/notifications' },
  { label: 'Projetos', path: '/projects' },
  { label: 'Organização', path: '/organization' },
  { label: 'Criar organização', path: '/onboarding' },
  { label: 'Aceitar convite', path: '/accept-invitation' },
] as const

function resolveTopLevelBreadcrumb(pathname: string): string {
  const breadcrumb = TOP_LEVEL_BREADCRUMBS.find(
    (item) => pathname === item.path || pathname.startsWith(`${item.path}/`),
  )
  if (breadcrumb) return breadcrumb.label
  if (pathname.startsWith('/new-collection-cards')) return 'Adicionar cartões'
  if (pathname.startsWith('/new-collection')) return 'Nova coleção'
  if (pathname.startsWith('/flashcards')) return 'Coleção'
  return 'Twinflash'
}

interface AppHeaderProps {
  /** Environment label shown at the end of the bar. It arrives by prop so the header never reads the environment: the route does. */
  environment: string
}

export function AppHeader({ environment }: Readonly<AppHeaderProps>) {
  const router = useRouter()
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const topLevel = resolveTopLevelBreadcrumb(pathname)
  const { isReviewing, sessionXp } = useStudyStatus()
  const searchInputRef = useRef<HTMLInputElement>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const historyIndex = router.history.location.state.__TSR_index ?? 0
  const canGoBack = historyIndex > 0
  const canGoForward = historyIndex < router.history.length - 1

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchInputRef.current?.focus()
      }
    }

    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [])

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const query = searchQuery.trim().toLocaleLowerCase()
    if (!query) return

    const destination = TOP_LEVEL_BREADCRUMBS.find(
      (item) =>
        item.label.toLocaleLowerCase().includes(query) ||
        item.path.toLocaleLowerCase() === query ||
        item.path.slice(1).toLocaleLowerCase() === query,
    )

    if (!destination) return
    setSearchQuery('')
    void router.navigate({ to: destination.path })
  }

  return (
    <header className='flex h-(--header-height) shrink-0 items-center gap-2 border-b bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/80'>
      <SidebarTrigger aria-label='Alternar sidebar' className='-ml-1' />
      <div className='flex items-center gap-0.5'>
        <Button
          aria-label='Voltar no histórico'
          disabled={!canGoBack}
          onClick={() => router.history.back()}
          size='icon-sm'
          title='Voltar'
          variant='ghost'
        >
          <ArrowLeft />
        </Button>
        <Button
          aria-label='Avançar no histórico'
          disabled={!canGoForward}
          onClick={() => router.history.forward()}
          size='icon-sm'
          title='Avançar'
          variant='ghost'
        >
          <ArrowRight />
        </Button>
      </div>
      <Separator className='mr-2 data-[orientation=vertical]:h-4' orientation='vertical' />
      <Breadcrumb>
        <BreadcrumbList className='text-xs uppercase'>
          <BreadcrumbItem>
            <BreadcrumbLink className='font-semibold' render={<Link to='/dashboard' />}>
              Home
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage className='font-semibold'>{topLevel}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
      <search
        aria-label='Busca rápida'
        className='relative ml-2 hidden min-w-0 flex-1 md:flex md:max-w-sm'
      >
        <form className='relative w-full' onSubmit={submitSearch}>
          <Search className='pointer-events-none absolute top-1/2 left-3 z-10 size-4 -translate-y-1/2 text-muted-foreground' />
          <Input
            aria-label='Buscar uma página ou comando'
            className='pr-14 pl-9'
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder='Buscar página ou comando'
            ref={searchInputRef}
            type='search'
            value={searchQuery}
          />
          <kbd className='pointer-events-none absolute top-1/2 right-2 hidden -translate-y-1/2 rounded border bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground lg:inline'>
            ⌘K
          </kbd>
        </form>
      </search>
      <div className='ml-auto flex items-center gap-2'>
        <div className='flex items-center gap-1 text-xs'>
          <span className='whitespace-nowrap rounded-full bg-orange-500/10 px-2 py-1 text-orange-500'>
            🔥 6 dias
          </span>
          <span className='whitespace-nowrap rounded-full bg-primary/10 px-2 py-1 text-primary'>
            ✨ {isReviewing ? `+${sessionXp}` : '1.240'} XP
          </span>
        </div>
        <Button
          aria-label='Abrir notificações'
          render={<Link to='/notifications' />}
          size='icon'
          variant='ghost'
        >
          <Bell />
        </Button>
        <span className='hidden text-muted-foreground text-xs lg:inline'>{environment}</span>
      </div>
    </header>
  )
}
