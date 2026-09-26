CREATE UNIQUE INDEX "flashcards_organization_id_unique" ON "flashcards" USING btree ("organization_id","id");--> statement-breakpoint
ALTER TABLE "analysis_jobs" DROP CONSTRAINT "analysis_jobs_flashcard_id_flashcards_id_fk";
--> statement-breakpoint
ALTER TABLE "flashcard_analyses" DROP CONSTRAINT "flashcard_analyses_flashcard_id_flashcards_id_fk";
--> statement-breakpoint
ALTER TABLE "analysis_jobs" ADD CONSTRAINT "analysis_jobs_organization_flashcard_fk" FOREIGN KEY ("organization_id","flashcard_id") REFERENCES "public"."flashcards"("organization_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flashcard_analyses" ADD CONSTRAINT "flashcard_analyses_organization_flashcard_fk" FOREIGN KEY ("organization_id","flashcard_id") REFERENCES "public"."flashcards"("organization_id","id") ON DELETE cascade ON UPDATE no action;
