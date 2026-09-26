import type { Flashcard } from '@twincam/core/collections'

/** Mock cards for the flashcard stories, one per content shape the card must survive. */
export const flashcardStoryFixtures = {
  default: {
    back: 'Alvo Dumbledore.',
    createdAt: '2026-09-22T12:00:00.000Z',
    front: 'Quem é o diretor de Hogwarts durante a maior parte da série?',
    id: 'flashcard-story-default',
    notes: 'Personagens',
  },
  longContent: {
    back: 'Um objeto mágico que armazena um fragmento da alma de um bruxo, permitindo que ele sobreviva mesmo após a destruição do corpo. Voldemort criou sete deles, escondidos em objetos e seres de valor simbólico para ele.',
    createdAt: '2026-09-22T12:00:00.000Z',
    front:
      'O que é uma Horcrux e por que a destruição de todas elas era necessária para derrotar Voldemort?',
    id: 'flashcard-story-long',
    notes:
      'Aparece pela primeira vez em O Enigma do Príncipe. Revise junto com os cartões sobre as Relíquias da Morte.',
  },
  withoutNotes: {
    back: 'Expecto Patronum.',
    createdAt: '2026-09-22T12:00:00.000Z',
    front: 'Qual feitiço afasta os dementadores?',
    id: 'flashcard-story-no-notes',
    notes: null,
  },
} as const satisfies Record<string, Flashcard>
