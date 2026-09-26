\set c random(1, 8000)
select id, front, back, notes, created_at from flashcards_inline
where organization_id = 'o' || (:c % 100) and collection_id = 'c' || :c and archived_at is null
order by created_at, id limit 50;
