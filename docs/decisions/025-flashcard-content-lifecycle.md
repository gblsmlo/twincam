# Decision 025: flashcard content is archived and starter collections are workspace-provisioned

Status: active

## Context

Collections and flashcards are workspace-owned, and study answers reference
their rows. Physical deletion cascades through study history. New organizations
also need usable starter content without relying on the demo database seed.

## Decision

- New organizations are provisioned with the six starter collections and their
  initial cards after Better Auth creates the organization and its owner.
- Provisioning uses Drizzle under the organization's workspace transaction. It
  is idempotent: deterministic IDs are scoped to the organization, inserts do
  not overwrite existing collection/card content, and a retry fills missing
  rows after a partial failure.
- The demo organization keeps its existing seed IDs to avoid breaking saved
  demo URLs. Other organizations use organization-scoped IDs.
- Editing a collection or card updates its current content. Past session views
  therefore show the current card text for that ID.
- Archiving sets `archived_at`; active lists and new study sessions exclude the
  item. The row stays available to already-started sessions and answers. A
  collection archive also archives its active cards. This phase does not expose
  restore or permanent purge.

## Consequences

- Collection and card edits and archives remain inside the authenticated
  workspace repository boundary.
- Session history survives ordinary archive operations. Permanent purge would
  need an explicit retention rule and separate operation.
- Starter content is available to every newly created workspace, while edits
  made by members are preserved when provisioning is retried.

## Revisit when

- Users need to restore or permanently remove archived content.
- Historical sessions must preserve the exact text shown at answer time.
- Starter content must be localized or versioned for already-created
  organizations.
