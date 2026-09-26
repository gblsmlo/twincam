import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button } from '@twincam/ui/components/button'
import { expect, within } from 'storybook/test'

import { AppPageLayout } from '../../../../web/src/layouts/app-page-layout'

function ContentPlaceholder() {
  return (
    <div className='flex h-64 items-center justify-center rounded-lg border border-dashed text-muted-foreground text-sm'>
      Conteúdo da página
    </div>
  )
}

const meta = {
  args: {
    actions: <Button variant='outline'>Ação da página</Button>,
    children: <ContentPlaceholder />,
    description: 'Organize seus cartões por assunto e estude no seu ritmo.',
    title: 'Coleções',
    width: 'wide',
  },
  argTypes: {
    width: { control: 'inline-radio', options: ['wide', 'narrow'] },
  },
  component: AppPageLayout,
  parameters: {
    docs: {
      description: {
        component:
          'Moldura de uma página autenticada dentro do `AppContent`: largura máxima, respiro por breakpoint, o cabeçalho com título, descrição e ações, e a rolagem da página. `wide` serve grades e listas; `narrow`, uma coluna de leitura ou formulário.',
      },
    },
    layout: 'fullscreen',
  },
  tags: ['autodocs', 'storybook-test'],
  title: 'AppPageLayout',
} satisfies Meta<typeof AppPageLayout>

export default meta

type Story = StoryObj<typeof meta>

// Width in jsdom would pass without resolving the class; the max width is the
// contract of this frame, so it is measured in the browser.
const pageWidth = (canvasElement: HTMLElement) =>
  canvasElement.querySelector('[data-slot="app-page-layout"]')?.getBoundingClientRect().width

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(canvas.getByRole('main')).toBeTruthy()
    await expect(canvas.getByRole('heading', { level: 1, name: 'Coleções' })).toBeTruthy()
    await expect(canvas.getByRole('button', { name: 'Ação da página' })).toBeTruthy()
    await expect(pageWidth(canvasElement)).toBe(1152)
  },
}

export const Narrow: Story = {
  args: { title: 'Criar flashcard', width: 'narrow' },
  play: async ({ canvasElement }) => {
    await expect(pageWidth(canvasElement)).toBe(768)
  },
}

export const WithoutHeader: Story = {
  args: { title: undefined },
  parameters: {
    docs: {
      description: {
        story:
          'Sem `title`, a página desenha o próprio cabeçalho no conteúdo, como o destaque do Dashboard; descrição e ações são ignoradas.',
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(canvas.queryByRole('heading', { level: 1 })).toBeNull()
    await expect(canvas.queryByRole('button', { name: 'Ação da página' })).toBeNull()
  },
}

export const NarrowViewport: Story = {
  globals: { viewport: { isRotated: false, value: 'mobile' } },
  parameters: {
    docs: {
      description: {
        story: 'No celular o cabeçalho empilha as ações abaixo do título.',
      },
    },
  },
}
