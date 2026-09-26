\set o random(0, 99)
select count(*), max(created_at) from flashcards_inline where organization_id = 'o' || :o and archived_at is null;
