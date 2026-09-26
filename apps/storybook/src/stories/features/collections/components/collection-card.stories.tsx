import { CollectionCard } from '@features/collections/components/collection-card'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, screen, userEvent, within } from 'storybook/test'

import {
  collectionStoryFixture,
  withCollectionsStorySurface,
} from '../../../../test-utils/collections-story-surface'
import { withFeatureSurface } from '../../../../test-utils/feature-story-surface'

const meta = {
  args: {
    accuracy: 86,
    collection: collectionStoryFixture,
    flashcardCount: 24,
    lastStudiedAt: '2026-09-23T18:00:00.000Z',
    now: new Date('2026-09-25T12:00:00.000Z'),
  },
  component: CollectionCard,
  decorators: [withFeatureSurface, withCollectionsStorySurface],
  parameters: {
    docs: {
      description: {
        component:
          'A porta de entrada de um deck: o cartão inteiro é o link para os cartões da coleção. O rodapé resume o deck — quantos cartões ativos, quando foi estudado pela última vez e a taxa de acerto, calculada como na Decisão 024.',
      },
    },
    layout: 'fullscreen',
  },
  tags: ['autodocs', 'storybook-test'],
  title: 'Collections/CollectionCard',
} satisfies Meta<typeof CollectionCard>

export default meta

type Story = StoryObj<typeof meta>

// A `<footer>` inside an `<article>` has no landmark role to query by.
const footerOf = (element: HTMLElement) => {
  const footer = element.querySelector<HTMLElement>('[data-slot="collection-card-footer"]')
  if (!footer) throw new Error('Collection card footer not rendered')
  return footer
}

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const card = await canvas.findByRole('article', { name: collectionStoryFixture.name })
    const footer = footerOf(card)

    await expect(footer).toHaveTextContent('24 cartões')
    await expect(footer).toHaveTextContent('anteontem')
    await expect(footer).toHaveTextContent('86% de acerto')
    await expect(
      canvas.getByRole('link', { name: `Abrir coleção ${collectionStoryFixture.name}` }),
    ).toHaveAttribute('href', `/flashcards?collectionId=${collectionStoryFixture.id}`)
  },
}

export const NeverStudied: Story = {
  args: { accuracy: null, lastStudiedAt: null },
  parameters: {
    docs: {
      description: {
        story: 'Sem nenhuma resposta, não há taxa de acerto para mostrar — nem um 0% enganoso.',
      },
    },
  },
  play: async ({ canvasElement }) => {
    const footer = footerOf(canvasElement)

    await expect(footer).toHaveTextContent('Nunca estudado')
    await expect(footer).toHaveTextContent('Sem revisões')
  },
}

export const EmptyCollection: Story = {
  args: { accuracy: null, flashcardCount: 0, lastStudiedAt: null },
}

export const SingleCard: Story = {
  args: { flashcardCount: 1 },
  play: async ({ canvasElement }) => {
    await expect(footerOf(canvasElement)).toHaveTextContent('1 cartão')
  },
}

export const LongContent: Story = {
  args: {
    collection: {
      ...collectionStoryFixture,
      color: 'violet',
      description:
        'Feitiços, poções, criaturas mágicas, personagens secundários e a linha do tempo completa dos sete livros, com referências aos filmes.',
      name: 'Harry Potter e o universo expandido do mundo bruxo',
    },
    flashcardCount: 1284,
  },
  parameters: {
    docs: {
      description: {
        story:
          'Descrição corta em duas linhas; o rodapé não quebra com contagem de quatro dígitos.',
      },
    },
  },
  play: async ({ canvasElement }) => {
    const footer = footerOf(canvasElement)
    const lineHeight = Number.parseFloat(getComputedStyle(footer).lineHeight)

    // The footer is one row: a wrap would be layout, visible only in a real browser.
    await expect(footer.getBoundingClientRect().height).toBeLessThan(lineHeight * 2 + 24)
  },
}

export const WithActions: Story = {
  args: { onArchive: fn(), onEdit: fn() },
  parameters: {
    docs: {
      description: {
        story: 'Editar e arquivar ficam num menu acima do link, sem abrir a coleção.',
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const trigger = within(canvasElement).getByRole('button', {
      name: `Ações da coleção ${collectionStoryFixture.name}`,
    })

    await userEvent.click(trigger)
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Editar' }))
    await expect(args.onEdit).toHaveBeenCalledOnce()

    await userEvent.click(trigger)
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Arquivar' }))
    await expect(args.onArchive).toHaveBeenCalledOnce()
  },
}
