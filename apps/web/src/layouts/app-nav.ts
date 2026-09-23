import type { LinkProps } from '@tanstack/react-router'
import type { LucideIcon } from 'lucide-react'
import { BookOpen, LayoutDashboard, Library, Settings2 } from 'lucide-react'

export type AppNavAvailability = 'active' | 'planned' | 'hidden'

type AppNavItemBase = {
  id: string
  label: string
  icon: LucideIcon
}

type ActiveAppNavItem = AppNavItemBase & {
  availability: Extract<AppNavAvailability, 'active'>
  to: LinkProps['to']
  search?: LinkProps['search']
}

type PlannedAppNavItem = AppNavItemBase & {
  availability: Exclude<AppNavAvailability, 'active'>
  to?: never
  search?: never
}

export type AppNavItem = ActiveAppNavItem | PlannedAppNavItem

export type AppNavGroup = {
  id: string
  items: readonly AppNavItem[]
}

export const APP_NAV_GROUPS: readonly AppNavGroup[] = [
  {
    id: 'study',
    items: [
      {
        availability: 'active',
        icon: LayoutDashboard,
        id: 'dashboard',
        label: 'Dashboard',
        to: '/dashboard',
      },
      {
        availability: 'active',
        icon: Library,
        id: 'collections',
        label: 'Coleções',
        to: '/collections',
      },
      {
        availability: 'active',
        icon: BookOpen,
        id: 'flashcards',
        label: 'Flashcards',
        to: '/flashcards',
      },
      {
        availability: 'planned',
        icon: Settings2,
        id: 'settings',
        label: 'Configurações',
      },
    ],
  },
] as const

export const APP_NAV_ITEMS: readonly AppNavItem[] = APP_NAV_GROUPS.flatMap((group) => group.items)
