CREATE TABLE "study_achievements" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"user_id" text NOT NULL,
	"key" text NOT NULL,
	"unlocked_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "study_achievements_key_check" CHECK (key in ('first_session', 'streak_5', 'accuracy_90'))
);
--> statement-breakpoint
ALTER TABLE "study_achievements" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "study_sessions" ADD COLUMN "xp_earned" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "study_sessions" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "study_answers" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
UPDATE "study_sessions" AS session SET "xp_earned" = answer_totals.xp FROM (SELECT "organization_id", "session_id", count(*) FILTER (WHERE rating = 'correct')::integer * 10 AS xp FROM "study_answers" GROUP BY "organization_id", "session_id") AS answer_totals WHERE session."organization_id" = answer_totals."organization_id" AND session."id" = answer_totals."session_id" AND session."status" = 'completed';--> statement-breakpoint
ALTER TABLE "study_answers" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "study_sessions" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "study_achievements" ADD CONSTRAINT "study_achievements_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_achievements" ADD CONSTRAINT "study_achievements_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "study_achievements_organization_user_key_unique" ON "study_achievements" USING btree ("organization_id","user_id","key");--> statement-breakpoint
CREATE INDEX "study_achievements_organization_user_idx" ON "study_achievements" USING btree ("organization_id","user_id");--> statement-breakpoint
ALTER TABLE "study_sessions" ADD CONSTRAINT "study_sessions_xp_earned_nonnegative_check" CHECK ("study_sessions"."xp_earned" >= 0);--> statement-breakpoint
CREATE POLICY "study_achievements_workspace_isolation" ON "study_achievements" AS PERMISSIVE FOR ALL TO public USING (organization_id = current_setting('app.workspace_id', true)) WITH CHECK (organization_id = current_setting('app.workspace_id', true));--> statement-breakpoint
ALTER TABLE "study_achievements" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "study_achievements" TO twincam_workspace;
