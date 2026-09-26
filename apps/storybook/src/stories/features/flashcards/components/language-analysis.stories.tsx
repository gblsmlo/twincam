import { FlashcardItem } from '@features/flashcards/components/flashcard-item'
import {
  LanguageAnalysis,
  type LanguageAnalysisProps,
} from '@features/flashcards/components/language-analysis'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { Flashcard } from '@twincam/core/collections'
import type { CardAnalysis, WordAnalysis } from '@twincam/core/language-analysis'
import { expect, fn, userEvent, within } from 'storybook/test'

import { withFeatureSurface } from '../../../../test-utils/feature-story-surface'

type LanguageCard = {
  analysis: CardAnalysis
  card: Pick<Flashcard, 'back' | 'front' | 'notes'>
}

const running: WordAnalysis = {
  form: 'running',
  forms: 'run · ran · run · running',
  ipa: '/ˈrʌnɪŋ/',
  lemma: 'run',
  meaning: 'correndo',
  partOfSpeech: 'verb',
  soundsLike: 'RÂ-nin',
  tense: {
    explanation: 'Forma -ing: ação em andamento. Sozinha, é o gerúndio ("correndo").',
    name: 'Present Participle',
  },
  vowelSound: 'O "u" soa como /ʌ/, um "â" curto e aberto — não como o "u" de "uva".',
}

const cards = {
  phrase: {
    analysis: {
      englishSide: 'front',
      grammarTip: {
        body: 'Have/has + been + verbo com -ing descreve algo que começou no passado e continua até agora. Em português, "tem corrido" ou "vem correndo".',
        title: 'Present Perfect Continuous',
      },
      ipa: '/ʃi hæz bɪn ˈrʌnɪŋ ˈɛvri ˈmɔːrnɪŋ/',
      status: 'ready',
      words: [
        {
          form: 'has',
          forms: 'have · has · had · having',
          ipa: '/hæz/',
          lemma: 'have',
          meaning: 'tem (auxiliar)',
          partOfSpeech: 'verb',
          soundsLike: 'RÉZ',
          tense: {
            explanation: 'Auxiliar no presente, 3ª pessoa do singular (she → has).',
            name: 'Present Perfect',
          },
          vowelSound: 'O "a" soa como /æ/, entre o "é" e o "á", com a boca bem aberta.',
        },
        {
          ...running,
          tense: {
            explanation:
              'Dentro de "has been running": ação contínua que começou antes e segue até agora.',
            name: 'Present Perfect Continuous',
          },
        },
        {
          form: 'morning',
          forms: 'morning · mornings',
          ipa: '/ˈmɔːrnɪŋ/',
          lemma: 'morning',
          meaning: 'manhã',
          partOfSpeech: 'noun',
          soundsLike: 'MÓR-nin',
          tense: null,
          vowelSound: 'O "or" soa como /ɔːr/, um "ó" longo com o "r" retroflexo americano.',
        },
      ],
    },
    card: {
      back: 'Ela tem corrido todas as manhãs.',
      front: 'She has been running every morning.',
      notes: null,
    },
  },
  portugueseToEnglish: {
    analysis: {
      englishSide: 'back',
      grammarTip: {
        body: 'Em inglês o adjetivo vem antes do substantivo e não varia em gênero nem número: "a red car", "two red cars".',
        title: 'Ordem do adjetivo',
      },
      ipa: '/aɪ bɔːt ə rɛd kɑːr ˈjɛstərdeɪ/',
      status: 'ready',
      words: [
        {
          form: 'bought',
          forms: 'buy · bought · bought · buying',
          ipa: '/bɔːt/',
          lemma: 'buy',
          meaning: 'comprei',
          partOfSpeech: 'verb',
          soundsLike: 'BÓT',
          tense: {
            explanation:
              'Ação terminada em um momento definido do passado ("yesterday"). Verbo irregular.',
            name: 'Simple Past',
          },
          vowelSound: 'O "ough" soa como /ɔː/, um "ó" longo. O "gh" é mudo.',
        },
        {
          form: 'red',
          forms: null,
          ipa: '/rɛd/',
          lemma: 'red',
          meaning: 'vermelho',
          partOfSpeech: 'adjective',
          soundsLike: 'RÉD',
          tense: null,
          vowelSound: 'O "e" soa como /ɛ/, um "é" curto. O "r" inicial não é o "rr" do português.',
        },
      ],
    },
    card: {
      back: 'I bought a red car yesterday.',
      front: 'Eu comprei um carro vermelho ontem.',
      notes: null,
    },
  },
  word: {
    analysis: {
      englishSide: 'front',
      grammarTip: null,
      ipa: '/ˈrʌnɪŋ/',
      status: 'ready',
      words: [running],
    },
    card: { back: 'correndo', front: 'running', notes: 'Visto no treino de corrida.' },
  },
} as const satisfies Record<string, LanguageCard>

type StoryArgs = LanguageCard &
  Omit<LanguageAnalysisProps, 'analysis' | 'englishText'> & { face: 'front' | 'both' }

// The analysis as the study session renders it: in the back of the real card.
function LanguageAnalysisOnCard({ analysis, card, face, ...props }: StoryArgs) {
  const englishText =
    analysis.status === 'ready' && analysis.englishSide ? card[analysis.englishSide] : null

  return (
    <FlashcardItem
      appearance='flat'
      card={card}
      collectionName='Inglês do dia a dia'
      face={face}
      headingLevel={2}
    >
      <LanguageAnalysis analysis={analysis} englishText={englishText} {...props} />
    </FlashcardItem>
  )
}

const detail = (canvasElement: HTMLElement) => {
  const element = canvasElement.querySelector<HTMLElement>('[data-slot=word-detail]')
  if (!element) throw new Error('word detail not rendered')
  return within(element)
}

const meta = {
  args: {
    ...cards.phrase,
    face: 'both',
    onListen: fn(),
    onRetry: fn(),
    retrying: false,
  },
  argTypes: {
    analysis: { control: false },
    card: { control: false },
    face: { control: 'inline-radio', options: ['front', 'both'] },
  },
  component: LanguageAnalysisOnCard,
  decorators: [withFeatureSurface],
  parameters: {
    docs: {
      description: {
        component:
          'A análise linguística no verso de um cartão de coleção de inglês (Decisão 027), dentro do `FlashcardItem` como na sessão de estudo. É sempre do lado em inglês, para um brasileiro aprendendo inglês: IPA, pronúncia aproximada, som da vogal, classe gramatical, tempo verbal e formas de cada palavra do cartão.',
      },
    },
    layout: 'fullscreen',
  },
  tags: ['autodocs', 'storybook-test'],
  title: 'Flashcards/LanguageAnalysis',
} satisfies Meta<typeof LanguageAnalysisOnCard>

export default meta

type Story = StoryObj<typeof meta>

export const Question: Story = {
  args: { face: 'front' },
  parameters: {
    docs: { description: { story: 'Antes de revelar, a análise fica escondida com o verso.' } },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(canvas.getByText('Inglês do dia a dia')).toBeVisible()
    await expect(canvas.queryByText(cards.phrase.card.back)).toBeNull()
    await expect(canvas.queryByText('Pronúncia')).toBeNull()
  },
}

export const Phrase: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(canvas.getByText(cards.phrase.card.back)).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: /Ouvir/ }))
    await expect(args.onListen).toHaveBeenCalledWith(cards.phrase.card.front)
    await expect(detail(canvasElement).getByText('Present Perfect')).toBeVisible()

    await userEvent.click(canvas.getByRole('button', { name: /^morning/ }))
    await expect(canvas.getByRole('button', { name: /^morning/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(detail(canvasElement).queryByText('Tempo verbal')).toBeNull()
    await expect(detail(canvasElement).getByText('MÓR-nin')).toBeVisible()
  },
}

export const Word: Story = {
  args: cards.word,
  parameters: {
    docs: {
      description: {
        story:
          'Cartão de uma palavra: sem seletor, o detalhe aparece direto. As observações continuam no rodapé do cartão.',
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(canvas.queryByRole('button', { name: /^running/ })).toBeNull()
    await expect(detail(canvasElement).getByText('RÂ-nin')).toBeVisible()
    await expect(canvas.getByText('Observações')).toBeVisible()
  },
}

export const PortugueseToEnglish: Story = {
  args: cards.portugueseToEnglish,
  parameters: {
    docs: {
      description: {
        story:
          'Com o português na frente, a análise continua sendo do inglês, que aqui é a resposta.',
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(canvas.getByText(cards.portugueseToEnglish.analysis.ipa)).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: /Ouvir/ }))
    await expect(args.onListen).toHaveBeenCalledWith(cards.portugueseToEnglish.card.back)
    await userEvent.click(canvas.getByRole('button', { name: /^red/ }))
    await expect(canvas.getByText('Ordem do adjetivo')).toBeVisible()
  },
}

export const NotEnglish: Story = {
  args: {
    analysis: { englishSide: null, grammarTip: null, ipa: null, status: 'ready', words: [] },
    card: { back: 'Expelliarmus.', front: 'Qual feitiço desarma um oponente?', notes: null },
  },
  parameters: {
    docs: {
      description: {
        story: 'Nenhum lado está em inglês: o cartão fica como um cartão neutro.',
      },
    },
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByText('Pronúncia')).toBeNull()
  },
}

export const Pending: Story = {
  args: { analysis: { status: 'pending' } },
  parameters: {
    docs: {
      description: {
        story:
          'O worker ainda não gerou a análise: o cartão já pode ser estudado, só o bloco espera.',
      },
    },
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('status')).toHaveTextContent(
      'Gerando a análise das palavras…',
    )
  },
}

export const Failed: Story = {
  args: { analysis: { status: 'failed' } },
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: /Tentar de novo/ }))
    await expect(args.onRetry).toHaveBeenCalledOnce()
  },
}

export const Retrying: Story = {
  args: { analysis: { status: 'failed' }, retrying: true },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('button', { name: /Pedindo/ })).toBeDisabled()
  },
}

export const Mobile: Story = {
  globals: { viewport: { isRotated: false, value: 'mobile' } },
}
