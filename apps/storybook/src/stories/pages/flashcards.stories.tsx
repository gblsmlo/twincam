import { FlashcardsPage } from '@features/flashcards'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, within } from 'storybook/test'

import {
  collectionStoryFixture,
  withCollectionsStorySurface,
} from '../../test-utils/collections-story-surface'

const meta = {
  args: {
    collectionId: collectionStoryFixture.id,
    onCollectionChange: fn(),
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
    await expect(await canvas.findByRole('heading', { name: 'Seus flashcards' })).toBeTruthy()
    await expect(await canvas.findByRole('heading', { name: 'Cartões da coleção' })).toBeTruthy()
    await expect(await canvas.findByText('bom dia')).toBeTruthy()
    await expect(canvas.getByRole('button', { name: 'Adicionar cartão' })).toBeTruthy()
  },
}
