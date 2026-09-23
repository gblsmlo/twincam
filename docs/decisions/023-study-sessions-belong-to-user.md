# 023 — Study sessions belong to their initiating user

**State:** active

## Context

Collections and flashcards are shared by the active workspace (Decision 022),
but a person's answers and unfinished study session describe their own
learning activity. Sharing those records with every workspace member would
expose personal progress and allow another member to continue the session.

## Decision

A study session and its answers belong to the authenticated user who started
it. Every study API operation scopes by both the active workspace and that
user. Workspace row-level security remains the database isolation boundary;
the user ownership check is applied in the persistence queries.

## Consequences

- The actor ID comes from authenticated context, never from a request body.
- A user cannot read, answer, or abandon another member's session, even in the
  same workspace.
- A workspace can still remove its study records through the existing
  workspace data lifecycle; retention across workspace deletion is not part
  of this release.

## Revisit when

The product needs shared classroom sessions, delegated review, or workspace
administrators to inspect member study activity.
