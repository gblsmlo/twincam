CREATE TABLE "study_answers" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"session_id" text NOT NULL,
	"collection_id" text NOT NULL,
	"flashcard_id" text NOT NULL,
	"rating" text NOT NULL,
	"answered_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "study_answers_rating_check" CHECK (rating in ('correct', 'review'))
);
--> statement-breakpoint
ALTER TABLE "study_answers" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "study_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"collection_id" text NOT NULL,
	"user_id" text NOT NULL,
	"card_ids" jsonb NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	CONSTRAINT "study_sessions_status_check" CHECK (status in ('active', 'completed', 'abandoned')),
	CONSTRAINT "study_sessions_card_ids_nonempty_check" CHECK (jsonb_array_length("study_sessions"."card_ids") > 0)
);
--> statement-breakpoint
ALTER TABLE "study_sessions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE UNIQUE INDEX "study_sessions_organization_id_id_collection_unique" ON "study_sessions" USING btree ("organization_id","id","collection_id");--> statement-breakpoint
CREATE UNIQUE INDEX "flashcards_organization_collection_id_unique" ON "flashcards" USING btree ("organization_id","collection_id","id");--> statement-breakpoint
ALTER TABLE "study_answers" ADD CONSTRAINT "study_answers_organization_session_collection_fk" FOREIGN KEY ("organization_id","session_id","collection_id") REFERENCES "public"."study_sessions"("organization_id","id","collection_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_answers" ADD CONSTRAINT "study_answers_organization_collection_flashcard_fk" FOREIGN KEY ("organization_id","collection_id","flashcard_id") REFERENCES "public"."flashcards"("organization_id","collection_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_sessions" ADD CONSTRAINT "study_sessions_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_sessions" ADD CONSTRAINT "study_sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_sessions" ADD CONSTRAINT "study_sessions_organization_collection_fk" FOREIGN KEY ("organization_id","collection_id") REFERENCES "public"."collections"("organization_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "study_answers_organization_session_card_unique" ON "study_answers" USING btree ("organization_id","session_id","flashcard_id");--> statement-breakpoint
CREATE INDEX "study_answers_organization_session_idx" ON "study_answers" USING btree ("organization_id","session_id");--> statement-breakpoint
CREATE INDEX "study_sessions_organization_user_started_idx" ON "study_sessions" USING btree ("organization_id","user_id","started_at");--> statement-breakpoint
CREATE POLICY "study_answers_workspace_isolation" ON "study_answers" AS PERMISSIVE FOR ALL TO public USING (organization_id = current_setting('app.workspace_id', true)) WITH CHECK (organization_id = current_setting('app.workspace_id', true));--> statement-breakpoint
CREATE POLICY "study_sessions_workspace_isolation" ON "study_sessions" AS PERMISSIVE FOR ALL TO public USING (organization_id = current_setting('app.workspace_id', true)) WITH CHECK (organization_id = current_setting('app.workspace_id', true));--> statement-breakpoint
ALTER TABLE "study_sessions" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "study_answers" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "study_sessions" TO twincam_workspace;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "study_answers" TO twincam_workspace;
