\set c random(1, 8000)
select f.id, f.front, f.back, x.status, x.context,
  (select jsonb_agg(l.payload order by array_position(x.lexicon_ids, l.id)) from lexicon_entries l where l.id = any(x.lexicon_ids)) words
from flashcards_plain f
left join flashcard_contexts x on x.flashcard_id = f.id
where f.organization_id = 'o' || (:c % 100) and f.collection_id = 'c' || :c and f.archived_at is null
order by f.created_at, f.id limit 20;
