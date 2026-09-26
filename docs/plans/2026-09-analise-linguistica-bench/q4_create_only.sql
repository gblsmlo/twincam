\set c random(1, 8000)
insert into flashcards_plain (id, organization_id, collection_id, front, back, created_at)
values (gen_random_uuid()::text, 'o' || (:c % 100), 'c' || :c, 'running', 'correndo', now());
