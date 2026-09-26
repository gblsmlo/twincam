# 024 — Flashcard progress uses completed-session XP and UTC activity days

**State:** active

## Context

The study flow records an explicit self-assessment for every answered card.
Progress needs a reproducible score and calendar rule so reloads, retries and
different app servers report the same values.

## Decision

- A correct self-assessment earns 10 XP; “preciso revisar” earns 0 XP.
- XP is credited only when every card in a session has an accepted answer.
  Abandoned sessions retain answers for accuracy and activity, but earn no XP.
- A level is the user's completed-session XP divided into 250-point bands,
  starting at level 1.
- Accuracy is correct answers divided by all accepted answers, including
  answers from abandoned sessions. An empty history has no accuracy value.
- A streak counts consecutive UTC dates that contain a completed session. The
  current streak remains active through the next UTC day without a completion.
- Achievements unlock once per user in the active workspace: first completed
  session, five consecutive completed days, and at least 90% accuracy on a
  completed session containing ten or more cards.

## Consequences

- XP is persisted on the session completion transition, in the same workspace
  transaction that accepts its last answer; retrying cannot grant it twice.
- Dashboard activity uses UTC because the account has no timezone preference.
- The summary and dashboard derive their counts from accepted answers and
  completed session records.

## Revisit when

The product adds configurable rewards, partial-session rewards, a profile
timezone, or a different cross-workspace progress model.
