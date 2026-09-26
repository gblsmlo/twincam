\set o random(0, 99)
select count(*), max(created_at) from flashcards_plain where organization_id = 'o' || :o and archived_at is null;
