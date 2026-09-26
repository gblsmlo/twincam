import { collectionColorOptions } from '@features/collections/collection-colors'
import { FlashcardItem } from '@features/flashcards/components/flashcard-item'
import { flashcardStoryFixtures } from '@features/flashcards/storybook/flashcard-story-fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { collectionColors } from '@twincam/core/collections'
import { expect, fn, screen, userEvent, within } from 'storybook/test'

import { withFeatureSurface } from '../../../../test-utils/feature-story-surface'
import { booleanArgType } from '../../../../test-utils/story-arg-types'

const { default: defaultCard, longContent, withoutNotes } = flashcardStoryFixtures

const meta = {
  args: {
    appearance: 'stacked',
    card: defaultCard,
    collectionName: 'Harry Potter',
    color: 'gray',
    disabled: false,
    face: 'both',
    onStudy: fn(),
    size: 'default',
  },
  argTypes: {
    appearance: { control: 'inline-radio', options: ['stacked', 'flat', 'outline'] },
    color: { control: 'select', options: collectionColors },
    disabled: booleanArgType,
    face: { control: 'inline-radio', options: ['both', 'front', 'back'] },
    headingLevel: { control: 'inline-radio', options: [2, 3] },
    size: { control: 'inline-radio', options: ['default', 'compact'] },
  },
  component: FlashcardItem,
  decorators: [withFeatureSurface],
  parameters: {
    docs: {
      description: {
        component:
          'Um botão cobre o cartão inteiro e inicia a sessão de estudo a partir dele; o menu de ações fica acima desse botão, porque botão dentro de botão é HTML inválido. Três eixos de variant: `size` (densidade), `face` (lado visível) e `appearance` (moldura na cor da coleção). Editar e arquivar só aparecem quando a página passa o callback.',
      },
    },
    layout: 'fullscreen',
  },
  tags: ['autodocs', 'storybook-test'],
  title: 'Flashcards/FlashcardItem',
} satisfies Meta<typeof FlashcardItem>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    const card = canvas.getByRole('article', { name: defaultCard.front })

    await expect(within(card).getByText('Observações')).toBeTruthy()
    await expect(within(card).getByText('Harry Potter')).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: `Estudar ${defaultCard.front}` }))
    await expect(args.onStudy).toHaveBeenCalledOnce()
    await expect(canvas.queryByRole('button', { name: /Ações do cartão/ })).toBeNull()
  },
}

export const WithoutNotes: Story = {
  args: { card: withoutNotes },
  parameters: {
    docs: { description: { story: 'Sem observações, o rodapé some em vez de ficar vazio.' } },
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByText('Observações')).toBeNull()
  },
}

export const LongContent: Story = {
  args: { card: longContent },
  parameters: {
    docs: {
      description: {
        story: 'Frente, verso e observações no tamanho que primeiro força o cartão a crescer.',
      },
    },
  },
}

export const UnknownCollection: Story = {
  args: { collectionName: undefined },
  parameters: {
    docs: {
      description: {
        story:
          'Enquanto o nome da coleção não chega, a linha some em vez de mostrar um rótulo genérico.',
      },
    },
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByText('Harry Potter')).toBeNull()
  },
}

export const Compact: Story = {
  args: { card: longContent, size: 'compact' },
  parameters: {
    docs: {
      description: {
        story:
          'Para listas densas: sem o nome da coleção e sem observações, e frente e verso cortados em duas linhas.',
      },
    },
  },
  play: async ({ canvasElement }) => {
    const card = within(canvasElement).getByRole('article', { name: longContent.front })

    await expect(within(card).queryByText('Harry Potter')).toBeNull()
    await expect(within(card).queryByText('Observações')).toBeNull()
    // Two lines at most: the clamp is layout, so it only holds in a real browser.
    const front = within(card).getByRole('heading', { name: longContent.front })
    const lineHeight = Number.parseFloat(getComputedStyle(front).lineHeight)
    await expect(front.getBoundingClientRect().height).toBeLessThanOrEqual(lineHeight * 2 + 1)
  },
}

export const FrontOnly: Story = {
  args: { face: 'front' },
  parameters: {
    docs: {
      description: {
        story:
          'Só a pergunta, para quando o verso ainda não deve ser visto. As observações vão junto com o verso.',
      },
    },
  },
  play: async ({ canvasElement }) => {
    const card = within(canvasElement).getByRole('article', { name: defaultCard.front })

    await expect(within(card).getByText(defaultCard.front)).toBeVisible()
    await expect(within(card).queryByText(defaultCard.back)).toBeNull()
    await expect(within(card).queryByText('Observações')).toBeNull()
  },
}

export const BackOnly: Story = {
  args: { face: 'back' },
  parameters: {
    docs: {
      description: {
        story:
          'Só a resposta em destaque. A pergunta continua como nome acessível do cartão, fora da tela.',
      },
    },
  },
  play: async ({ canvasElement }) => {
    const card = within(canvasElement).getByRole('article', { name: defaultCard.front })

    await expect(within(card).getByText(defaultCard.back)).toBeVisible()
    await expect(within(card).getByRole('heading', { name: defaultCard.front })).toHaveClass(
      'sr-only',
    )
  },
}

export const Static: Story = {
  args: { appearance: 'flat', face: 'front', headingLevel: 2, onStudy: undefined },
  parameters: {
    docs: {
      description: {
        story:
          'Sem `onStudy` o cartão não é botão nem reage ao hover: é o modo da sessão de estudo, que troca `face` de `front` para `both` ao revelar a resposta e sobe a pergunta para `h2`.',
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(canvas.queryByRole('button')).toBeNull()
    await expect(canvas.getByRole('heading', { level: 2, name: defaultCard.front })).toBeTruthy()
    await expect(canvas.queryByText(defaultCard.back)).toBeNull()
  },
}

export const Flat: Story = {
  args: { appearance: 'flat', color: 'lavender' },
  parameters: {
    docs: { description: { story: 'Sem a folha de trás: a cor da coleção não aparece.' } },
  },
}

export const Outline: Story = {
  args: { appearance: 'outline', color: 'coral' },
  parameters: {
    docs: {
      description: { story: 'Sem a folha de trás, com a borda na cor da coleção.' },
    },
  },
  play: async ({ canvasElement }) => {
    const surface = within(canvasElement).getByRole('heading').closest('.border-2')

    await expect(surface).toHaveStyle({ borderColor: collectionColorOptions.coral.border })
  },
}

export const WithActions: Story = {
  args: { onArchive: fn(), onEdit: fn() },
  parameters: {
    docs: {
      description: {
        story:
          'Editar e arquivar ficam no menu do canto. Abrir o menu não inicia o estudo, embora o botão de estudar esteja embaixo dele.',
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    const trigger = canvas.getByRole('button', { name: `Ações do cartão ${defaultCard.front}` })

    await userEvent.click(trigger)
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Editar' }))
    await expect(args.onEdit).toHaveBeenCalledOnce()

    await userEvent.click(trigger)
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Arquivar' }))
    await expect(args.onArchive).toHaveBeenCalledOnce()
    await expect(args.onStudy).not.toHaveBeenCalled()
  },
}

export const Disabled: Story = {
  args: { disabled: true },
  parameters: {
    docs: {
      description: {
        story: 'Enquanto a sessão é criada, o cartão não aceita um segundo clique.',
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const study = within(canvasElement).getByRole('button', {
      name: `Estudar ${defaultCard.front}`,
    })

    await expect(study).toBeDisabled()
    await userEvent.click(study, { pointerEventsCheck: 0 })
    await expect(args.onStudy).not.toHaveBeenCalled()
  },
}

export const KeyboardFocus: Story = {
  args: { onEdit: fn() },
  parameters: {
    docs: {
      description: {
        story:
          'O foco pelo teclado passa primeiro pelo estudo, com o anel e a folha descendo como no hover, e depois pelo menu.',
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.tab()
    await expect(canvas.getByRole('button', { name: `Estudar ${defaultCard.front}` })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(args.onStudy).toHaveBeenCalledOnce()

    await userEvent.tab()
    await expect(canvas.getByRole('button', { name: /Ações do cartão/ })).toHaveFocus()
  },
}

export const Matrix: Story = {
  parameters: {
    docs: {
      description: {
        story: 'Aparência × densidade lado a lado, para comparar as variants numa só tela.',
      },
    },
  },
  render: (args) => (
    <div className='grid gap-6 sm:grid-cols-2'>
      {(['stacked', 'flat', 'outline'] as const).flatMap((appearance) =>
        (['default', 'compact'] as const).map((size) => (
          <div className='space-y-2' key={`${appearance}-${size}`}>
            <p className='font-mono text-muted-foreground text-xs'>
              {appearance} · {size}
            </p>
            <FlashcardItem {...args} appearance={appearance} color='mint' size={size} />
          </div>
        )),
      )}
    </div>
  ),
}
