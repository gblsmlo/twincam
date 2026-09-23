import { sql } from 'drizzle-orm'

import { db } from './client'
import { collections, flashcards } from './schema'

const DEFAULT_COLLECTIONS = [
  {
    id: 'default_english_essential',
    name: 'Inglês essencial',
    description: 'Frases para conversas do dia a dia e situações comuns.',
    color: 'blue',
    cards: [
      {
        portuguese: 'Prazer em conhecer você.',
        english: 'Nice to meet you.',
        example: "Hi, I'm Ana. Nice to meet you.",
      },
      {
        portuguese: 'De onde você é?',
        english: 'Where are you from?',
        example: "I'm from Fortaleza, Brazil.",
      },
      {
        portuguese: 'Como foi a sua viagem?',
        english: 'How was your journey?',
        example: 'It was fine, thanks.',
      },
      {
        portuguese: 'Pode me ajudar, por favor?',
        english: 'Could you help me, please?',
        example: 'Could you help me find the station?',
      },
      {
        portuguese: 'Quanto custa isto?',
        english: 'How much is this?',
        example: 'How much is this shirt?',
      },
      {
        portuguese: 'Onde fica o banheiro?',
        english: 'Where is the restroom?',
        example: 'Excuse me, where is the restroom?',
      },
    ],
  },
  {
    id: 'default_english_travel',
    name: 'Inglês para viagens',
    description: 'Aeroporto, hotel, restaurante e tudo para sua próxima viagem.',
    color: 'green',
    cards: [
      {
        portuguese: 'Esta é a fila certa para o check-in?',
        english: 'Is this the right line for check-in?',
        example: 'Excuse me, is this the right line for check-in?',
      },
      {
        portuguese: 'Onde posso retirar minha bagagem?',
        english: 'Where can I collect my luggage?',
        example: 'Where can I collect my luggage after the flight?',
      },
      {
        portuguese: 'Tenho uma reserva em nome de Silva.',
        english: 'I have a reservation under Silva.',
        example: 'Hello, I have a reservation under Silva.',
      },
      {
        portuguese: 'Pode chamar um táxi para mim?',
        english: 'Could you call a taxi for me?',
        example: 'Could you call a taxi for me, please?',
      },
      {
        portuguese: 'Posso reservar uma mesa para duas pessoas?',
        english: 'Can I book a table for two, please?',
        example: 'Can I book a table for two tonight, please?',
      },
      {
        portuguese: 'Para viagem, por favor.',
        english: 'Take away, please.',
        example: 'Two coffees to take away, please.',
      },
    ],
  },
  {
    id: 'default_english_work',
    name: 'Inglês no trabalho',
    description: 'Vocabulário para reuniões, mensagens e apresentações.',
    color: 'violet',
    cards: [
      {
        portuguese: 'O que posso fazer para ajudar?',
        english: 'What can I help you with?',
        example: 'What can I help you with before the meeting?',
      },
      {
        portuguese: 'Vou enviar isso hoje.',
        english: "I'll send it today.",
        example: "I'll send the updated file today.",
      },
      {
        portuguese: 'Qual é a prioridade?',
        english: "What's the priority?",
        example: "What's the priority for this week?",
      },
      {
        portuguese: 'Podemos remarcar a reunião?',
        english: 'Could we reschedule the meeting?',
        example: 'Could we reschedule the meeting for tomorrow?',
      },
      {
        portuguese: 'Boa ideia. Concordo.',
        english: 'Agreed. Good idea.',
        example: 'Agreed. Good idea. I can help with that.',
      },
      {
        portuguese: 'Quais são os próximos passos?',
        english: 'What are the next steps?',
        example: 'What are the next steps after this call?',
      },
    ],
  },
  {
    id: 'default_common_verbs',
    name: 'Verbos mais usados',
    description: 'Uma revisão rápida para ganhar confiança ao falar.',
    color: 'peach',
    cards: [
      {
        portuguese: 'Estou pronto(a).',
        english: "I'm ready.",
        example: 'I am ready to start.',
      },
      {
        portuguese: 'Tenho uma pergunta.',
        english: 'I have a question.',
        example: 'I have a question about the schedule.',
      },
      {
        portuguese: 'Faço o meu melhor.',
        english: 'I do my best.',
        example: 'I do my best every day.',
      },
      {
        portuguese: 'Vamos fazer um plano.',
        english: "Let's make a plan.",
        example: "Let's make a plan for the weekend.",
      },
      {
        portuguese: 'Eu retorno para você.',
        english: "I'll get back to you.",
        example: "I'll get back to you this afternoon.",
      },
      {
        portuguese: 'Preciso ir agora.',
        english: 'I have to go now.',
        example: 'I have to go now, but I will call you later.',
      },
    ],
  },
  {
    id: 'default_false_cognates',
    name: 'Falsos cognatos',
    description: 'Palavras parecidas que mudam de sentido entre os idiomas.',
    color: 'pink',
    cards: [
      {
        portuguese: 'Actually quer dizer “atualmente” ou “na verdade”?',
        english: 'Actually = na verdade; currently = atualmente.',
        example: 'Actually, I live here now. = Na verdade, moro aqui agora.',
      },
      {
        portuguese: 'Pretend quer dizer “pretender” ou “fingir”?',
        english: 'Pretend = fingir; intend = pretender.',
        example: 'He pretended to be asleep. = Ele fingiu estar dormindo.',
      },
      {
        portuguese: 'Eventually quer dizer “eventualmente” ou “por fim”?',
        english: 'Eventually = por fim; possibly = possivelmente.',
        example: 'We eventually found the hotel. = Por fim, encontramos o hotel.',
      },
      {
        portuguese: 'Sensible quer dizer “sensível” ou “sensato”?',
        english: 'Sensible = sensato; sensitive = sensível.',
        example: "That's a sensible choice. = Essa é uma escolha sensata.",
      },
      {
        portuguese: 'Library quer dizer “livraria” ou “biblioteca”?',
        english: 'Library = biblioteca; bookstore = livraria.',
        example: 'The library closes at six. = A biblioteca fecha às seis.',
      },
      {
        portuguese: 'Push quer dizer “puxar” ou “empurrar”?',
        english: 'Push = empurrar; pull = puxar.',
        example: "Push the door; don't pull it. = Empurre a porta; não a puxe.",
      },
    ],
  },
  {
    id: 'default_unlocking_phrases',
    name: 'Frases para destravar',
    description: 'Expressões curtas para começar a falar sem travar.',
    color: 'teal',
    cards: [
      {
        portuguese: 'Pode repetir, por favor?',
        english: 'Could you say that again, please?',
        example: 'Sorry, could you say that again, please?',
      },
      {
        portuguese: 'Pode repetir mais devagar?',
        english: 'Can you repeat that more slowly, please?',
        example: 'I am still learning. Can you repeat that more slowly, please?',
      },
      {
        portuguese: 'O que significa “___”?',
        english: 'What does “___” mean?',
        example: 'What does “platform” mean?',
      },
      {
        portuguese: 'Como se diz “___” em inglês?',
        english: 'How do you say “___” in English?',
        example: 'How do you say “saudade” in English?',
      },
      {
        portuguese: 'Deixe-me pensar por um instante.',
        english: 'Let me think for a moment.',
        example: 'That is a good question. Let me think for a moment.',
      },
      {
        portuguese: 'O que quero dizer é…',
        english: 'What I mean is…',
        example: 'What I mean is, we can try again tomorrow.',
      },
    ],
  },
] as const

export const seedDefaultCollections = async (organizationId: string, userId: string) => {
  await db.transaction(async (tx) => {
    await tx
      .insert(collections)
      .values(
        DEFAULT_COLLECTIONS.map(({ color, description, id, name }) => ({
          color,
          createdByUserId: userId,
          description,
          id,
          name,
          organizationId,
        })),
      )
      .onConflictDoUpdate({
        set: {
          color: sql`excluded.color`,
          description: sql`excluded.description`,
          name: sql`excluded.name`,
        },
        target: collections.id,
      })

    await tx
      .insert(flashcards)
      .values(
        DEFAULT_COLLECTIONS.flatMap(({ cards, id: collectionId }) =>
          cards.map((card, index) => ({
            ...card,
            collectionId,
            id: `${collectionId}_${index + 1}`,
            organizationId,
          })),
        ),
      )
      .onConflictDoNothing({ target: flashcards.id })
  })
}
