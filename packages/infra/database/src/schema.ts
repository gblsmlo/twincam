import {
  collectionColors,
  collectionDescriptionRule,
  collectionLanguages,
  collectionNameRule,
  flashcardNotesRule,
  flashcardTextRule,
} from '@twincam/core/collections'
import {
  type LexiconEntry,
  type SentenceContext,
  cardAnalysisStatuses,
  cardSides,
} from '@twincam/core/language-analysis'
import { projectNameRule, projectStatuses } from '@twincam/core/projects/field-rules'
import { studyAchievementKeys } from '@twincam/core/study'
import { relations, sql } from 'drizzle-orm'
import {
  bigint,
  boolean,
  check,
  customType,
  foreignKey,
  index,
  integer,
  pgPolicy,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core'

/**
 * `jsonb` for the Bun SQL driver. Bun serializes a `jsonb` parameter itself,
 * and Drizzle's `jsonb()` stringifies it first, so the column would store a
 * JSON string instead of the value. Rows written that way still read back as
 * the value, because a string from the driver is parsed.
 */
const jsonb = <TData>(name: string) =>
  customType<{ data: TData; driverData: TData | string }>({
    dataType: () => 'jsonb',
    fromDriver: (value) => (typeof value === 'string' ? (JSON.parse(value) as TData) : value),
    toDriver: (value) => value,
  })(name)

export const users = pgTable('users', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  twoFactorEnabled: boolean('two_factor_enabled').default(false),
})

export const organizations = pgTable(
  'organizations',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    logo: text('logo'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    metadata: text('metadata'),
  },
  (table) => [index('organizations_slug_idx').on(table.slug)],
)

export const sessions = pgTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    token: text('token').notNull().unique(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    activeOrganizationId: text('active_organization_id').references(() => organizations.id, {
      onDelete: 'set null',
    }),
  },
  (table) => [
    index('sessions_user_id_idx').on(table.userId),
    index('sessions_active_organization_id_idx').on(table.activeOrganizationId),
  ],
)

export const accounts = pgTable(
  'accounts',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
    scope: text('scope'),
    password: text('password'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('accounts_user_id_idx').on(table.userId)],
)

export const verifications = pgTable(
  'verifications',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('verifications_identifier_idx').on(table.identifier)],
)

export const members = pgTable(
  'members',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: text('role').notNull().default('member'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('members_organization_id_idx').on(table.organizationId),
    index('members_user_id_idx').on(table.userId),
    uniqueIndex('members_organization_user_unique').on(table.organizationId, table.userId),
  ],
)

export const invitations = pgTable(
  'invitations',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    role: text('role'),
    status: text('status').notNull().default('pending'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    inviterId: text('inviter_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
  },
  (table) => [
    index('invitations_organization_id_idx').on(table.organizationId),
    index('invitations_email_idx').on(table.email),
  ],
)

export const twoFactors = pgTable(
  'two_factors',
  {
    id: text('id').primaryKey(),
    secret: text('secret').notNull(),
    backupCodes: text('backup_codes').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    verified: boolean('verified').notNull().default(false),
  },
  (table) => [
    index('two_factors_secret_idx').on(table.secret),
    index('two_factors_user_id_idx').on(table.userId),
  ],
)

export const notificationOutbox = pgTable(
  'notification_outbox',
  {
    id: text('id').primaryKey(),
    eventType: text('event_type').notNull(),
    status: text('status').notNull().default('pending'),
    recipientEmail: text('recipient_email').notNull(),
    payload: jsonb<Record<string, unknown>>('payload').notNull(),
    attempts: integer('attempts').notNull().default(0),
    lastError: text('last_error'),
    availableAt: timestamp('available_at', { withTimezone: true }).notNull().defaultNow(),
    processedAt: timestamp('processed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('notification_outbox_status_available_at_idx').on(table.status, table.availableAt),
    index('notification_outbox_event_type_idx').on(table.eventType),
  ],
)

/**
 * The first tenant-owned table, and the shape every business table copies: an
 * `organization_id`, a policy that compares it with the workspace context the
 * transaction applies, and `FORCE ROW LEVEL SECURITY` in the migration, without
 * which the owner role — the one the runtime connects as — bypasses the policy
 * and the isolation tests pass for the wrong reason.
 *
 * `current_setting('app.workspace_id', true)` returns NULL with no context, and
 * the comparison filters every row: reading outside the workspace transaction
 * sees nothing instead of seeing everything.
 */
export const projects = pgTable(
  'projects',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    // The length is the contract's, read from the same constant the contract
    // reads: a column that accepts what the contract refuses stores rows no
    // client could have produced (Decision 020).
    name: varchar('name', { length: projectNameRule.max }).notNull(),
    description: text('description'),
    status: text('status').notNull().default('active'),
    createdByUserId: text('created_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('projects_organization_id_created_at_idx').on(table.organizationId, table.createdAt),
    uniqueIndex('projects_organization_id_name_unique').on(table.organizationId, table.name),
    // The catalogue is closed in the database too. `status` stays `text`, like
    // every other status in this schema, and the constraint is what refuses a
    // value the application never had a chance to check.
    check(
      'projects_status_check',
      sql.raw(`status in (${projectStatuses.map((status) => `'${status}'`).join(', ')})`),
    ),
    pgPolicy('projects_workspace_isolation', {
      as: 'permissive',
      for: 'all',
      to: 'public',
      using: sql`organization_id = current_setting('app.workspace_id', true)`,
      withCheck: sql`organization_id = current_setting('app.workspace_id', true)`,
    }),
  ],
)

export const collections = pgTable(
  'collections',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: collectionNameRule.max }).notNull(),
    description: varchar('description', { length: collectionDescriptionRule.max }),
    color: text('color').notNull().default('gray'),
    language: text('language'),
    createdByUserId: text('created_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
  },
  (table) => [
    check(
      'collections_name_nonblank_check',
      sql`${table.name} = btrim(${table.name}) and char_length(${table.name}) > 0`,
    ),
    check(
      'collections_description_nonblank_check',
      sql`${table.description} is null or (${table.description} = btrim(${table.description}) and char_length(${table.description}) > 0)`,
    ),
    check(
      'collections_color_check',
      sql.raw(`color in (${collectionColors.map((color) => `'${color}'`).join(', ')})`),
    ),
    check(
      'collections_language_check',
      sql.raw(
        `language is null or language in (${collectionLanguages.map((language) => `'${language}'`).join(', ')})`,
      ),
    ),
    uniqueIndex('collections_organization_id_id_unique').on(table.organizationId, table.id),
    index('collections_organization_id_created_at_idx').on(
      table.organizationId,
      table.createdAt,
      table.id,
    ),
    pgPolicy('collections_workspace_isolation', {
      as: 'permissive',
      for: 'all',
      to: 'public',
      using: sql`organization_id = current_setting('app.workspace_id', true)`,
      withCheck: sql`organization_id = current_setting('app.workspace_id', true)`,
    }),
  ],
)

export const flashcards = pgTable(
  'flashcards',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    collectionId: text('collection_id').notNull(),
    front: varchar('front', { length: flashcardTextRule.max }).notNull(),
    back: varchar('back', { length: flashcardTextRule.max }).notNull(),
    notes: varchar('notes', { length: flashcardNotesRule.max }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('flashcards_organization_collection_id_unique').on(
      table.organizationId,
      table.collectionId,
      table.id,
    ),
    // The target of the analysis tables' composite keys, which carry no collection.
    uniqueIndex('flashcards_organization_id_unique').on(table.organizationId, table.id),
    check(
      'flashcards_front_nonblank_check',
      sql`${table.front} = btrim(${table.front}) and char_length(${table.front}) > 0`,
    ),
    check(
      'flashcards_back_nonblank_check',
      sql`${table.back} = btrim(${table.back}) and char_length(${table.back}) > 0`,
    ),
    check(
      'flashcards_notes_nonblank_check',
      sql`${table.notes} is null or (${table.notes} = btrim(${table.notes}) and char_length(${table.notes}) > 0)`,
    ),
    foreignKey({
      columns: [table.organizationId, table.collectionId],
      foreignColumns: [collections.organizationId, collections.id],
      name: 'flashcards_organization_collection_fk',
    }).onDelete('cascade'),
    index('flashcards_organization_collection_created_at_idx').on(
      table.organizationId,
      table.collectionId,
      table.createdAt,
      table.id,
    ),
    pgPolicy('flashcards_workspace_isolation', {
      as: 'permissive',
      for: 'all',
      to: 'public',
      using: sql`organization_id = current_setting('app.workspace_id', true)`,
      withCheck: sql`organization_id = current_setting('app.workspace_id', true)`,
    }),
  ],
)

export const studySessions = pgTable(
  'study_sessions',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    collectionId: text('collection_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    cardIds: jsonb<string[]>('card_ids').notNull(),
    status: text('status').notNull().default('active'),
    xpEarned: integer('xp_earned').notNull().default(0),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
  },
  (table) => [
    check('study_sessions_status_check', sql.raw(`status in ('active', 'completed', 'abandoned')`)),
    check('study_sessions_xp_earned_nonnegative_check', sql`${table.xpEarned} >= 0`),
    check('study_sessions_card_ids_nonempty_check', sql`jsonb_array_length(${table.cardIds}) > 0`),
    uniqueIndex('study_sessions_organization_id_id_collection_unique').on(
      table.organizationId,
      table.id,
      table.collectionId,
    ),
    foreignKey({
      columns: [table.organizationId, table.collectionId],
      foreignColumns: [collections.organizationId, collections.id],
      name: 'study_sessions_organization_collection_fk',
    }).onDelete('cascade'),
    index('study_sessions_organization_user_started_idx').on(
      table.organizationId,
      table.userId,
      table.startedAt,
    ),
    pgPolicy('study_sessions_workspace_isolation', {
      as: 'permissive',
      for: 'all',
      to: 'public',
      using: sql`organization_id = current_setting('app.workspace_id', true)`,
      withCheck: sql`organization_id = current_setting('app.workspace_id', true)`,
    }),
  ],
)

export const studyAnswers = pgTable(
  'study_answers',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id').notNull(),
    sessionId: text('session_id').notNull(),
    collectionId: text('collection_id').notNull(),
    flashcardId: text('flashcard_id').notNull(),
    rating: text('rating').notNull(),
    answeredAt: timestamp('answered_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check('study_answers_rating_check', sql.raw(`rating in ('correct', 'review')`)),
    uniqueIndex('study_answers_organization_session_card_unique').on(
      table.organizationId,
      table.sessionId,
      table.flashcardId,
    ),
    foreignKey({
      columns: [table.organizationId, table.sessionId, table.collectionId],
      foreignColumns: [studySessions.organizationId, studySessions.id, studySessions.collectionId],
      name: 'study_answers_organization_session_collection_fk',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.organizationId, table.collectionId, table.flashcardId],
      foreignColumns: [flashcards.organizationId, flashcards.collectionId, flashcards.id],
      name: 'study_answers_organization_collection_flashcard_fk',
    }).onDelete('cascade'),
    index('study_answers_organization_session_idx').on(table.organizationId, table.sessionId),
    pgPolicy('study_answers_workspace_isolation', {
      as: 'permissive',
      for: 'all',
      to: 'public',
      using: sql`organization_id = current_setting('app.workspace_id', true)`,
      withCheck: sql`organization_id = current_setting('app.workspace_id', true)`,
    }),
  ],
)

export const studyAchievements = pgTable(
  'study_achievements',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    key: text('key').notNull(),
    unlockedAt: timestamp('unlocked_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      'study_achievements_key_check',
      sql.raw(`key in (${studyAchievementKeys.map((key) => `'${key}'`).join(', ')})`),
    ),
    uniqueIndex('study_achievements_organization_user_key_unique').on(
      table.organizationId,
      table.userId,
      table.key,
    ),
    index('study_achievements_organization_user_idx').on(table.organizationId, table.userId),
    pgPolicy('study_achievements_workspace_isolation', {
      as: 'permissive',
      for: 'all',
      to: 'public',
      using: sql`organization_id = current_setting('app.workspace_id', true)`,
      withCheck: sql`organization_id = current_setting('app.workspace_id', true)`,
    }),
  ],
)

/**
 * The shared lexicon: what a word form is, independent of any card or
 * organization. It is the one application table outside workspace isolation,
 * because it holds only dictionary data — the form and its analysis, never a
 * user's text (Decision 028). The workspace role reads it; only the worker,
 * connected as the owner, writes it.
 */
export const lexiconEntries = pgTable(
  'lexicon_entries',
  {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    language: text('language').notNull(),
    form: text('form').notNull(),
    entry: jsonb<LexiconEntry>('entry').notNull(),
    /** The analyzer model that wrote the entry, to find what a model change should regenerate. */
    model: text('model').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('lexicon_entries_language_form_unique').on(table.language, table.form),
    check(
      'lexicon_entries_language_check',
      sql.raw(`language in (${collectionLanguages.map((language) => `'${language}'`).join(', ')})`),
    ),
  ],
)

/**
 * One card's analysis: its status and what only the card's sentence has. The
 * words themselves are read from the lexicon through `forms`.
 * `content_hash` is the card content the analysis belongs to; an edit changes
 * it and the result of an older job no longer applies.
 */
export const flashcardAnalyses = pgTable(
  'flashcard_analyses',
  {
    flashcardId: text('flashcard_id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    status: text('status').notNull().default('pending'),
    contentHash: text('content_hash').notNull(),
    englishSide: text('english_side'),
    forms: text('forms').array().notNull().default(sql`'{}'::text[]`),
    context: jsonb<SentenceContext>('context'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.organizationId, table.flashcardId],
      foreignColumns: [flashcards.organizationId, flashcards.id],
      name: 'flashcard_analyses_organization_flashcard_fk',
    }).onDelete('cascade'),
    check(
      'flashcard_analyses_status_check',
      sql.raw(`status in (${cardAnalysisStatuses.map((status) => `'${status}'`).join(', ')})`),
    ),
    check(
      'flashcard_analyses_english_side_check',
      sql.raw(
        `english_side is null or english_side in (${cardSides.map((side) => `'${side}'`).join(', ')})`,
      ),
    ),
    pgPolicy('flashcard_analyses_workspace_isolation', {
      as: 'permissive',
      for: 'all',
      to: 'public',
      using: sql`organization_id = current_setting('app.workspace_id', true)`,
      withCheck: sql`organization_id = current_setting('app.workspace_id', true)`,
    }),
  ],
)

/**
 * The analysis queue, written in the same transaction as the card (outbox) so
 * a card never exists without its job. The worker claims rows as the owner,
 * across organizations: RLS is enabled and not forced, so the owner is not
 * subject to it. The workspace role enqueues for its own organization only,
 * and its grant stops at inserting (Decision 028).
 */
export const analysisJobs = pgTable(
  'analysis_jobs',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    flashcardId: text('flashcard_id').notNull(),
    status: text('status').notNull().default('pending'),
    attempts: integer('attempts').notNull().default(0),
    runAfter: timestamp('run_after', { withTimezone: true }).notNull().defaultNow(),
    lockedAt: timestamp('locked_at', { withTimezone: true }),
    lastError: text('last_error'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.organizationId, table.flashcardId],
      foreignColumns: [flashcards.organizationId, flashcards.id],
      name: 'analysis_jobs_organization_flashcard_fk',
    }).onDelete('cascade'),
    check('analysis_jobs_status_check', sql.raw(`status in ('pending', 'processing')`)),
    index('analysis_jobs_pending_idx').on(table.runAfter, table.id).where(sql`status = 'pending'`),
    // One waiting job per card: editing a card twice before the worker runs
    // enqueues once. A job already processing does not block the next one.
    uniqueIndex('analysis_jobs_pending_flashcard_unique')
      .on(table.flashcardId)
      .where(sql`status = 'pending'`),
    pgPolicy('analysis_jobs_workspace_isolation', {
      as: 'permissive',
      for: 'all',
      to: 'public',
      using: sql`organization_id = current_setting('app.workspace_id', true)`,
      withCheck: sql`organization_id = current_setting('app.workspace_id', true)`,
    }),
  ],
)

export const collectionsRelations = relations(collections, ({ many }) => ({
  flashcards: many(flashcards),
}))

export const flashcardsRelations = relations(flashcards, ({ one }) => ({
  collection: one(collections, {
    fields: [flashcards.organizationId, flashcards.collectionId],
    references: [collections.organizationId, collections.id],
  }),
}))

export const usersRelations = relations(users, ({ many }) => ({
  accounts: many(accounts),
  invitations: many(invitations),
  memberships: many(members),
  sessions: many(sessions),
  twoFactors: many(twoFactors),
}))

export const organizationsRelations = relations(organizations, ({ many }) => ({
  invitations: many(invitations),
  members: many(members),
  sessions: many(sessions),
}))

export const authSchema = {
  accounts,
  invitations,
  members,
  organizations,
  sessions,
  twoFactors,
  users,
  verifications,
}

export const databaseSchema = {
  ...authSchema,
  analysisJobs,
  collections,
  flashcardAnalyses,
  flashcards,
  lexiconEntries,
  notificationOutbox,
  projects,
  studyAnswers,
  studyAchievements,
  studySessions,
}
