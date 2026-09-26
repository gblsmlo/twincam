\set c random(1, 8000)
begin;
with card as (
  insert into flashcards_plain (id, organization_id, collection_id, front, back, created_at)
  values (gen_random_uuid()::text, 'o' || (:c % 100), 'c' || :c, 'running', 'correndo', now())
  returning id, organization_id
), ctx as (
  insert into flashcard_contexts (flashcard_id, organization_id, status, content_hash, lexicon_ids)
  select id, organization_id, 'pending', md5('running correndo'), '{}' from card
)
insert into analysis_jobs (flashcard_id, organization_id) select id, organization_id from card;
commit;
