\set c random(1, 8000)
select f.id, f.front, f.back, a.status, a.payload from flashcards_plain f
left join flashcard_analyses a on a.flashcard_id = f.id
where f.organization_id = 'o' || (:c % 100) and f.collection_id = 'c' || :c and f.archived_at is null
order by f.created_at, f.id limit 20;
