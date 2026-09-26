ALTER TABLE "flashcards" RENAME COLUMN "portuguese" TO "front";--> statement-breakpoint
ALTER TABLE "flashcards" RENAME COLUMN "english" TO "back";--> statement-breakpoint
ALTER TABLE "flashcards" RENAME COLUMN "example" TO "notes";--> statement-breakpoint
ALTER TABLE "flashcards" DROP CONSTRAINT "flashcards_portuguese_nonblank_check";--> statement-breakpoint
ALTER TABLE "flashcards" DROP CONSTRAINT "flashcards_english_nonblank_check";--> statement-breakpoint
ALTER TABLE "flashcards" DROP CONSTRAINT "flashcards_example_nonblank_check";--> statement-breakpoint
ALTER TABLE "flashcards" ADD CONSTRAINT "flashcards_front_nonblank_check" CHECK ("flashcards"."front" = btrim("flashcards"."front") and char_length("flashcards"."front") > 0);--> statement-breakpoint
ALTER TABLE "flashcards" ADD CONSTRAINT "flashcards_back_nonblank_check" CHECK ("flashcards"."back" = btrim("flashcards"."back") and char_length("flashcards"."back") > 0);--> statement-breakpoint
ALTER TABLE "flashcards" ADD CONSTRAINT "flashcards_notes_nonblank_check" CHECK ("flashcards"."notes" is null or ("flashcards"."notes" = btrim("flashcards"."notes") and char_length("flashcards"."notes") > 0));