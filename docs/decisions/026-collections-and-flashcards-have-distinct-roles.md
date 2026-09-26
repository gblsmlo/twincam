# Decision 026: collections group a subject, flashcards hold study prompts

Status: active

## Context

The product presented collections and flashcards as parallel destinations even
though every flashcard belongs to one collection. The collection is the subject
being studied, while the card fields were fixed to Portuguese, English and an
example. That shape made a collection look like a deck and limited it to
language-learning content, so the distinction between the two concepts was
unclear.

## Decision

- A collection is a user's study subject or context, such as Harry Potter. It
  groups related flashcards and has its own name and description.
- A flashcard is one independently reviewable prompt and response. Its content
  uses a front, a back and optional notes, without assuming a specific learning
  domain.
- A collection can contain cards for different study goals, such as characters,
  spells and plot events. The first version does not create a second collection
  or a nested deck for each goal.
- Every flashcard belongs to exactly one collection. Study sessions continue to
  start from a collection and use its active cards.
- This refines the meaning of the collection in Decision 022 without changing
  its workspace ownership or the members who can access it.
- Collections are the library's primary navigation. Opening a collection leads
  to its cards and the actions to create cards or study them. Flashcards are not
  a separate top-level library.
- Starter collections represent study subjects. The Harry Potter collection
  demonstrates cards about different kinds of knowledge, rather than separate
  collections for characters, spells and plot events.

## Consequences

- Public collection contracts and database columns use generic `front`,
  `back` and `notes` fields. A migration renames the existing card columns and
  preserves their content.
- The Web form and study flow use the same neutral vocabulary; language-specific
  speech controls are removed from the generic study card.
- The main navigation exposes collections as the entry point. A collection's
  card list remains reachable from that collection.
- Existing card-to-collection ownership, workspace isolation, study progress
  and archive behavior remain unchanged (Decisions 022–025).

## Revisit when

Users need to filter or study subsets by goal independently, or a card needs a
content type with rules beyond a prompt, response and optional notes.
