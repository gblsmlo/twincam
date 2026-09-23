# 022 — The flashcard library is scoped to the active workspace

**State:** active

## Context

The first persisted version stores collections and flashcards under an
organization and applies workspace row-level security. The interface showed a
public/private choice, but the API did not persist visibility or implement a
public catalog. Changing ownership to a personal library would require a new
ownership and default-deck provisioning model across the API and database.

## Decision

For the first library release, a collection is the deck aggregate and belongs
to the active organization. Members of that organization share its decks and
cards. `createdByUserId` records attribution; it does not grant exclusive
ownership. There is no public catalog or per-deck privacy setting in this
release.

## Consequences

- Every collection and card read or write stays inside the active workspace
  transaction and its row-level security policy.
- The create-deck interface does not offer public/private controls.
- The library seed supplies starter decks to the seeded demo organization.
- Personal libraries, cross-workspace discovery and adding a public deck to a
  personal library need a separate product decision and authorization design.

## Revisit when

The product needs private personal decks, sharing between workspaces, or a
discoverable public catalog.
