# Decision 027: a collection may teach a language, and its cards get a linguistic analysis

Status: active

## Context

Decision 026 made cards neutral: a front, a back and notes, with no learning
domain. The product's audience is Brazilians learning English, and the back of
a language card should teach pronunciation, word class and tense. A neutral
collection such as Harry Potter must not trigger that analysis, nor pay for it.

## Decision

- A collection has an optional `language`. The catalogue is `en` only today;
  `null` keeps the collection neutral, as Decision 026 describes it.
- Only cards in a collection with a language get an analysis. It is generated
  in the background when the card is created, when a face is edited, and for
  the existing cards when the collection gains a language. It is never
  generated while studying.
- The analysis describes the English face, whichever face it is. The words are
  the card's own, taken by a deterministic tokenizer; the model never chooses
  them. Articles, pronouns, prepositions and conjunctions are left out;
  auxiliaries and modals stay, because they carry the tense.
- A card shows its analysis as pending, ready or failed. A failed card offers a
  retry.

## Consequences

- The collection contract and table gain `language`; the study card contract
  gains `analysis`, `null` outside a language collection.
- Removing a collection's language hides the analyses without deleting them;
  giving it back shows them again, and only changed cards are regenerated.
- How the analysis is stored and generated is Decision 028.

## Revisit when

- A second study language is requested.
- Learners ask to edit the analysis or to include function words.
