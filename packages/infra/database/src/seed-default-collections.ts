import { collections, flashcards } from './schema'
import { withWorkspaceTransaction } from './workspace'

const DEFAULT_COLLECTIONS = [
  {
    id: 'default_english_essential',
    name: 'Harry Potter',
    description: 'Personagens, feitiços e histórias do mundo bruxo.',
    color: 'blue',
    cards: [
      {
        front: 'Quem é o diretor de Hogwarts durante a maior parte da série?',
        back: 'Alvo Dumbledore.',
        notes: 'Personagens',
      },
      {
        front: 'Qual feitiço desarma um oponente?',
        back: 'Expelliarmus.',
        notes: 'Feitiços',
      },
      {
        front: 'A qual casa de Hogwarts Harry pertence?',
        back: 'Grifinória.',
        notes: 'Casas e personagens',
      },
      {
        front: 'Qual é o nome da coruja de Harry?',
        back: 'Edwiges.',
        notes: 'Personagens e criaturas',
      },
      {
        front: 'Qual esporte é praticado em vassouras?',
        back: 'Quadribol.',
        notes: 'Mundo bruxo',
      },
      {
        front: 'O que o feitiço Expecto Patronum conjura?',
        back: 'Um Patrono, que pode afastar dementadores.',
        notes: 'Feitiços e criaturas',
      },
    ],
  },
  {
    id: 'default_english_travel',
    name: 'Ciência e natureza',
    description: 'Conceitos fundamentais sobre vida, matéria e energia.',
    color: 'green',
    cards: [
      {
        front: 'Qual processo permite que as plantas transformem luz em energia química?',
        back: 'Fotossíntese.',
      },
      {
        front: 'Qual é a unidade básica que forma os seres vivos?',
        back: 'A célula.',
      },
      {
        front: 'Como se chama a mudança do estado líquido para o gasoso?',
        back: 'Vaporização.',
      },
    ],
  },
  {
    id: 'default_english_work',
    name: 'História do Brasil',
    description: 'Datas, movimentos e acontecimentos da história brasileira.',
    color: 'violet',
    cards: [
      {
        front: 'Em que ano foi proclamada a Independência do Brasil?',
        back: '1822.',
      },
      {
        front: 'Quem proclamou a Independência do Brasil?',
        back: 'Dom Pedro I.',
      },
      {
        front: 'Qual lei aboliu oficialmente a escravidão no Brasil?',
        back: 'Lei Áurea.',
        notes: 'Foi assinada em 13 de maio de 1888.',
      },
    ],
  },
  {
    id: 'default_common_verbs',
    name: 'Geografia',
    description: 'Lugares, capitais e características do planeta.',
    color: 'peach',
    cards: [
      {
        front: 'Qual é a capital do Brasil?',
        back: 'Brasília.',
      },
      {
        front: 'Qual é o maior oceano da Terra?',
        back: 'O oceano Pacífico.',
      },
      {
        front: 'Em qual continente fica o deserto do Saara?',
        back: 'África.',
      },
    ],
  },
  {
    id: 'default_false_cognates',
    name: 'Matemática',
    description: 'Fórmulas e ideias para resolver problemas.',
    color: 'pink',
    cards: [
      {
        front: 'Qual é a área de um retângulo de base 8 e altura 3?',
        back: '24 unidades quadradas.',
      },
      {
        front: 'Quanto é 15% de 200?',
        back: '30.',
      },
      {
        front: 'Como se calcula a média aritmética de um conjunto de valores?',
        back: 'Somando os valores e dividindo pela quantidade deles.',
      },
    ],
  },
  {
    id: 'default_unlocking_phrases',
    name: 'Literatura',
    description: 'Autores, obras e elementos de narrativa.',
    color: 'teal',
    cards: [
      {
        front: 'Quem escreveu Dom Casmurro?',
        back: 'Machado de Assis.',
      },
      {
        front: 'Como se chama a personagem central de Dom Casmurro?',
        back: 'Bento Santiago, conhecido como Bentinho.',
      },
      {
        front: 'O que é o narrador de uma história?',
        back: 'A voz que conta os acontecimentos da narrativa.',
      },
    ],
  },
] as const

export const seedDefaultCollections = async (organizationId: string, userId: string) => {
  const collectionIdFor = (key: string) =>
    organizationId === 'seed_organization'
      ? key
      : `starter_${organizationId.length}_${organizationId}_${key.replace(/^default_/, '')}`

  await withWorkspaceTransaction(organizationId, async (tx) => {
    await tx
      .insert(collections)
      .values(
        DEFAULT_COLLECTIONS.map(({ color, description, id, name }) => ({
          color,
          createdByUserId: userId,
          description,
          id: collectionIdFor(id),
          name,
          organizationId,
        })),
      )
      .onConflictDoNothing({ target: collections.id })

    await tx
      .insert(flashcards)
      .values(
        DEFAULT_COLLECTIONS.flatMap(({ cards, id }) => {
          const collectionId = collectionIdFor(id)
          return cards.map((card, index) => ({
            ...card,
            collectionId,
            id: `${collectionId}_${index + 1}`,
            organizationId,
          }))
        }),
      )
      .onConflictDoNothing({ target: flashcards.id })
  })
}
