import { FlashcardsPage } from '@features/flashcards'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'

import {
  collectionStoryFixture,
  withCollectionsStorySurface,
} from '../../test-utils/collections-story-surface'

const meta = {
  args: {
    collectionId: collectionStoryFixture.id,
  },
  component: FlashcardsPage,
  decorators: [withCollectionsStorySurface],
  parameters: { layout: 'fullscreen' },
  tags: ['autodocs', 'storybook-test'],
  title: 'Pages/Flashcards',
} satisfies Meta<typeof FlashcardsPage>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByRole('heading', { name: 'Harry Potter' })).toBeTruthy()
    await expect(await canvas.findByRole('heading', { name: 'Cartões da coleção' })).toBeTruthy()
    await expect(
      await canvas.findByText('Quem é o diretor de Hogwarts durante a maior parte da série?'),
    ).toBeTruthy()
    await expect(canvas.getByRole('link', { name: 'Adicionar cartão' })).toHaveAttribute(
      'href',
      `/flashcards/create?collectionId=${collectionStoryFixture.id}`,
    )
  },
}
