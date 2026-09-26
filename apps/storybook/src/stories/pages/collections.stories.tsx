import { CollectionsPage } from '@features/collections'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'

import {
  collectionStoryFixture,
  withCollectionsStorySurface,
} from '../../test-utils/collections-story-surface'

const meta = {
  component: CollectionsPage,
  decorators: [withCollectionsStorySurface],
  parameters: { layout: 'fullscreen' },
  tags: ['autodocs', 'storybook-test'],
  title: 'Pages/Collections',
} satisfies Meta<typeof CollectionsPage>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByRole('heading', { name: 'Coleções' })).toBeTruthy()
    await expect(await canvas.findByText('Harry Potter')).toBeTruthy()
    await expect(
      canvas.getByRole('link', { name: `Abrir coleção ${collectionStoryFixture.name}` }),
    ).toHaveAttribute('href', `/flashcards?collectionId=${collectionStoryFixture.id}`)
  },
}
