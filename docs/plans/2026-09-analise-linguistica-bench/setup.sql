-- Benchmark: where the linguistic analysis lives.
-- D1 inline  : flashcards_inline.analysis jsonb (same row as the card)
-- D2 side    : flashcards_plain + flashcard_analyses (1:1, full payload)
-- D3 lexicon : flashcards_plain + flashcard_contexts (per-card context, refs) + lexicon_entries (global, per word form)
-- Scale: 100 orgs, 8 000 collections, 200 000 cards (25 per collection),
-- 70% single-word cards, 30% phrase cards; words drawn from a skewed 20 000-word vocabulary.
\timing on
select setseed(0.42);

drop table if exists flashcards_inline, flashcards_plain, flashcard_analyses, flashcard_contexts,
  lexicon_entries, analysis_jobs, vocab cascade;

-- Realistic payloads: the prototype's Portuguese prose, so pglz compresses like production would.
create table vocab as
select n, 'word' || n as form from generate_series(1, 20000) n;

create or replace function word_payload(w text) returns jsonb language sql immutable as $$
  select jsonb_build_object(
    'word', w, 'lemma', w, 'partOfSpeech', 'verbo', 'meaning', 'correndo (' || w || ')',
    'ipa', '/ˈrʌnɪŋ/', 'soundsLike', 'RÂ-nin',
    'vowelSound', 'O "u" de ' || w || ' soa como /ʌ/, um "â" curto e aberto — não como o "u" de "uva".',
    'forms', w || ' · ran · run · ' || w || 'ing')
$$;

create or replace function context_payload(words text[]) returns jsonb language sql immutable as $$
  select jsonb_build_object(
    'tense', jsonb_build_object('name', 'Present Perfect Continuous',
      'explanation', 'Forma -ing dentro de "has been ' || words[1] || '": ação contínua que começou antes e segue até agora.'),
    'grammarTip', jsonb_build_object('title', 'Present Perfect Continuous',
      'body', 'Have/has + been + verbo com -ing descreve algo que começou no passado e continua até agora. Em português, "tem corrido" ou "vem correndo".'),
    'englishIpa', '/ʃi hæz bɪn ˈrʌnɪŋ ˈɛvri ˈmɔːrnɪŋ/')
$$;

-- Card skeleton shared by every design.
create temp table seed as
select
  'f' || i as id,
  'o' || (c % 100) as organization_id,
  'c' || c as collection_id,
  phrase,
  words,
  array_to_string(words, ' ') as front,
  'tradução de ' || array_to_string(words, ' ') as back,
  timestamptz '2026-01-01' + (i || ' seconds')::interval as created_at
from (
  select i, (i % 8000) + 1 as c, random() < 0.3 as phrase
  from generate_series(1, 200000) i
) s
cross join lateral (
  select array_agg('word' || (1 + floor(20000 * power(random(), 3)))::int) as words
  from generate_series(1, case when s.phrase then 4 + (s.i % 3) else 1 end) g
  where s.i is not null
) w;

-- D1
create table flashcards_inline (
  id text primary key, organization_id text not null, collection_id text not null,
  front varchar(1000) not null, back varchar(1000) not null, notes varchar(2000),
  created_at timestamptz not null, archived_at timestamptz, analysis jsonb
);
insert into flashcards_inline
select id, organization_id, collection_id, front, back, null, created_at, null,
  jsonb_build_object('words', (select jsonb_agg(word_payload(x)) from unnest(words) x))
    || case when phrase then context_payload(words) else '{}'::jsonb end
from seed;
create index on flashcards_inline (organization_id, collection_id, created_at, id) where archived_at is null;

-- D2 and D3 share the narrow card table
create table flashcards_plain (
  id text primary key, organization_id text not null, collection_id text not null,
  front varchar(1000) not null, back varchar(1000) not null, notes varchar(2000),
  created_at timestamptz not null, archived_at timestamptz
);
insert into flashcards_plain select id, organization_id, collection_id, front, back, null, created_at, null from seed;
create index on flashcards_plain (organization_id, collection_id, created_at, id) where archived_at is null;

create table flashcard_analyses (
  flashcard_id text primary key, organization_id text not null,
  status text not null, content_hash text not null, payload jsonb
);
insert into flashcard_analyses
select f.id, f.organization_id, 'ready', md5(f.front || f.back), i.analysis
from seed f join flashcards_inline i using (id);

-- D3: one global row per word form, per-card context only where the card is a phrase
create table lexicon_entries (
  id bigint generated always as identity primary key,
  language text not null, form text not null, payload jsonb not null,
  unique (language, form)
);
insert into lexicon_entries (language, form, payload)
select 'en', x, word_payload(x) from (select distinct unnest(words) x from seed) d;

create table flashcard_contexts (
  flashcard_id text primary key, organization_id text not null,
  status text not null, content_hash text not null,
  lexicon_ids bigint[] not null, context jsonb
);
insert into flashcard_contexts
select s.id, s.organization_id, 'ready', md5(s.front || s.back),
  (select array_agg(l.id order by ord) from unnest(s.words) with ordinality u(x, ord)
     join lexicon_entries l on l.language = 'en' and l.form = u.x),
  case when s.phrase then context_payload(s.words) end
from seed s;

-- Queue for the background worker (transactional outbox)
create table analysis_jobs (
  id bigint generated always as identity primary key,
  flashcard_id text not null, organization_id text not null,
  status text not null default 'pending', attempts int not null default 0,
  run_after timestamptz not null default now(), locked_at timestamptz
);
create index analysis_jobs_pending on analysis_jobs (run_after, id) where status = 'pending';

vacuum analyze;

select relname, pg_size_pretty(pg_total_relation_size(oid)) total,
  pg_size_pretty(pg_relation_size(oid)) heap,
  pg_size_pretty(pg_total_relation_size(oid) - pg_relation_size(oid) - pg_indexes_size(oid)) toast,
  pg_size_pretty(pg_indexes_size(oid)) idx
from pg_class
where relname in ('flashcards_inline','flashcards_plain','flashcard_analyses','flashcard_contexts','lexicon_entries')
order by relname;

select count(*) filter (where phrase) phrase_cards, count(*) cards,
  (select count(*) from lexicon_entries) distinct_words,
  (select sum(array_length(words,1)) from seed) word_occurrences
from seed;

select avg(pg_column_size(analysis))::int avg_stored_bytes, avg(octet_length(analysis::text))::int avg_raw_bytes
from flashcards_inline;
