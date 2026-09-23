CREATE TABLE "collections" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"name" varchar(80) NOT NULL,
	"description" varchar(280),
	"created_by_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "collections" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "flashcards" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"collection_id" text NOT NULL,
	"portuguese" varchar(1000) NOT NULL,
	"english" varchar(1000) NOT NULL,
	"example" varchar(2000),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "flashcards" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "collections" ADD CONSTRAINT "collections_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "collections" ADD CONSTRAINT "collections_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flashcards" ADD CONSTRAINT "flashcards_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "collections_organization_id_id_unique" ON "collections" USING btree ("organization_id","id");--> statement-breakpoint
ALTER TABLE "flashcards" ADD CONSTRAINT "flashcards_organization_collection_fk" FOREIGN KEY ("organization_id","collection_id") REFERENCES "public"."collections"("organization_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "collections_organization_id_created_at_idx" ON "collections" USING btree ("organization_id","created_at","id");--> statement-breakpoint
CREATE INDEX "flashcards_organization_collection_created_at_idx" ON "flashcards" USING btree ("organization_id","collection_id","created_at","id");--> statement-breakpoint
CREATE POLICY "collections_workspace_isolation" ON "collections" AS PERMISSIVE FOR ALL TO public USING (organization_id = current_setting('app.workspace_id', true)) WITH CHECK (organization_id = current_setting('app.workspace_id', true));--> statement-breakpoint
CREATE POLICY "flashcards_workspace_isolation" ON "flashcards" AS PERMISSIVE FOR ALL TO public USING (organization_id = current_setting('app.workspace_id', true)) WITH CHECK (organization_id = current_setting('app.workspace_id', true));--> statement-breakpoint
ALTER TABLE "collections" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "flashcards" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "collections" TO twincam_workspace;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "flashcards" TO twincam_workspace;
