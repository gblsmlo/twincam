import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { AppHeader } from '../../../../web/src/layouts/app-header'
import { withAppShell } from '../../test-utils/app-story-surface'

const meta = {
  args: { environment: 'development' },
  component: AppHeader,
  decorators: [withAppShell],
  parameters: {
    appPath: '/collections',
    docs: {
      description: {
        component:
          'Barra superior das rotas autenticadas. O breadcrumb nasce do caminho atual, a busca rápida navega para a primeira página cujo nome contém o termo e ⌘K / Ctrl+K leva o foco até ela. O ambiente chega por prop: o header não lê ambiente, quem lê é a rota.',
      },
    },
    layout: 'fullscreen',
  },
  tags: ['autodocs', 'storybook-test'],
  title: 'AppHeader',
} satisfies Meta<typeof AppHeader>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const breadcrumb = await canvas.findByRole('navigation', { name: 'breadcrumb' })

    await expect(within(breadcrumb).getByText('Coleções')).toHaveAttribute('aria-current', 'page')
    await expect(canvas.getByRole('button', { name: 'Voltar no histórico' })).toBeDisabled()
    await expect(canvas.getByRole('button', { name: 'Avançar no histórico' })).toBeDisabled()
    await expect(canvas.getByText('development')).toBeTruthy()
  },
}

export const SearchNavigates: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'A busca leva à página e empilha a navegação no histórico, o que habilita o botão de voltar.',
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const search = await canvas.findByRole('searchbox', { name: 'Buscar uma página ou comando' })

    await userEvent.type(search, 'notif{Enter}')

    const breadcrumb = canvas.getByRole('navigation', { name: 'breadcrumb' })
    await waitFor(() => expect(within(breadcrumb).getByText('Notificações')).toBeTruthy())
    await expect(search).toHaveValue('')
    await expect(canvas.getByRole('button', { name: 'Voltar no histórico' })).toBeEnabled()
  },
}

export const SearchShortcut: Story = {
  parameters: {
    docs: { description: { story: 'Ctrl+K (⌘K no macOS) leva o foco à busca de qualquer ponto.' } },
  },
  play: async ({ canvasElement }) => {
    const search = await within(canvasElement).findByRole('searchbox')

    await userEvent.keyboard('{Control>}k{/Control}')
    await expect(search).toHaveFocus()
  },
}

export const NestedRoute: Story = {
  parameters: {
    appPath: '/new-collection',
    docs: {
      description: {
        story: 'Rotas fora da navegação principal ganham um rótulo próprio no breadcrumb.',
      },
    },
  },
  play: async ({ canvasElement }) => {
    const breadcrumb = await within(canvasElement).findByRole('navigation', { name: 'breadcrumb' })

    await expect(within(breadcrumb).getByText('Nova coleção')).toBeTruthy()
  },
}

export const NarrowViewport: Story = {
  globals: { viewport: { isRotated: false, value: 'mobile' } },
  parameters: {
    docs: {
      description: {
        story: 'Abaixo de `md` a busca rápida sai da barra; breadcrumb e status continuam.',
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(await canvas.findByRole('navigation', { name: 'breadcrumb' })).toBeVisible()
    await expect(canvas.queryByRole('searchbox')).toBeNull()
  },
}
