CREATE TABLE "analysis_jobs" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"flashcard_id" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"run_after" timestamp with time zone DEFAULT now() NOT NULL,
	"locked_at" timestamp with time zone,
	"last_error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "analysis_jobs_status_check" CHECK (status in ('pending', 'processing'))
);
--> statement-breakpoint
ALTER TABLE "analysis_jobs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "flashcard_analyses" (
	"flashcard_id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"content_hash" text NOT NULL,
	"english_side" text,
	"forms" text[] DEFAULT '{}'::text[] NOT NULL,
	"context" jsonb,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "flashcard_analyses_status_check" CHECK (status in ('pending', 'ready', 'failed')),
	CONSTRAINT "flashcard_analyses_english_side_check" CHECK (english_side is null or english_side in ('front', 'back'))
);
--> statement-breakpoint
ALTER TABLE "flashcard_analyses" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "lexicon_entries" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "lexicon_entries_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"language" text NOT NULL,
	"form" text NOT NULL,
	"entry" jsonb NOT NULL,
	"model" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lexicon_entries_language_check" CHECK (language in ('en'))
);
--> statement-breakpoint
ALTER TABLE "collections" ADD COLUMN "language" text;--> statement-breakpoint
ALTER TABLE "analysis_jobs" ADD CONSTRAINT "analysis_jobs_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analysis_jobs" ADD CONSTRAINT "analysis_jobs_flashcard_id_flashcards_id_fk" FOREIGN KEY ("flashcard_id") REFERENCES "public"."flashcards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flashcard_analyses" ADD CONSTRAINT "flashcard_analyses_flashcard_id_flashcards_id_fk" FOREIGN KEY ("flashcard_id") REFERENCES "public"."flashcards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flashcard_analyses" ADD CONSTRAINT "flashcard_analyses_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "analysis_jobs_pending_idx" ON "analysis_jobs" USING btree ("run_after","id") WHERE status = 'pending';--> statement-breakpoint
CREATE UNIQUE INDEX "analysis_jobs_pending_flashcard_unique" ON "analysis_jobs" USING btree ("flashcard_id") WHERE status = 'pending';--> statement-breakpoint
CREATE UNIQUE INDEX "lexicon_entries_language_form_unique" ON "lexicon_entries" USING btree ("language","form");--> statement-breakpoint
ALTER TABLE "collections" ADD CONSTRAINT "collections_language_check" CHECK (language is null or language in ('en'));--> statement-breakpoint
CREATE POLICY "analysis_jobs_workspace_isolation" ON "analysis_jobs" AS PERMISSIVE FOR ALL TO public USING (organization_id = current_setting('app.workspace_id', true)) WITH CHECK (organization_id = current_setting('app.workspace_id', true));--> statement-breakpoint
CREATE POLICY "flashcard_analyses_workspace_isolation" ON "flashcard_analyses" AS PERMISSIVE FOR ALL TO public USING (organization_id = current_setting('app.workspace_id', true)) WITH CHECK (organization_id = current_setting('app.workspace_id', true));--> statement-breakpoint
ALTER TABLE "flashcard_analyses" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "flashcard_analyses" TO twincam_workspace;--> statement-breakpoint
-- The lexicon is shared dictionary data: the workspace reads it, the worker
-- (owner) is its only writer (Decision 028).
GRANT SELECT ON "lexicon_entries" TO twincam_workspace;--> statement-breakpoint
-- The worker claims jobs as the owner, across organizations, so RLS is not
-- forced here. The workspace only enqueues: INSERT, plus SELECT on the two
-- columns ON CONFLICT reads through the arbiter index.
GRANT INSERT ON "analysis_jobs" TO twincam_workspace;--> statement-breakpoint
GRANT SELECT ("flashcard_id", "status") ON "analysis_jobs" TO twincam_workspace;
