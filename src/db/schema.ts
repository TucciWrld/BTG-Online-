import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const viewerPreferences = pgTable('viewer_preferences', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  targetUrl: text('target_url')
    .notNull()
    .default('https://tucciwrld.github.io/Uga-Hot-Wheels-Play/'),
  dataSaverMode: boolean('data_saver_mode').notNull().default(true),
  autoLockLandscape: boolean('auto_lock_landscape').notNull().default(true),
  ramPreloadEnabled: boolean('ram_preload_enabled').notNull().default(true),
  vramWarmupEnabled: boolean('vram_warmup_enabled').notNull().default(true),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const cacheSnapshots = pgTable('cache_snapshots', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  targetUrl: text('target_url').notNull(),
  cachedAssetsCount: integer('cached_assets_count').notNull().default(0),
  cachedBytes: integer('cached_bytes').notNull().default(0),
  ramBytes: integer('ram_bytes').notNull().default(0),
  vramTexturesWarmed: integer('vram_textures_warmed').notNull().default(0),
  loadDurationMs: integer('load_duration_ms').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const strategyQueries = pgTable('strategy_queries', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  prompt: text('prompt').notNull(),
  answer: text('answer').notNull(),
  thinkingSummary: text('thinking_summary'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const garageRenders = pgTable('garage_renders', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  prompt: text('prompt').notNull(),
  aspectRatio: text('aspect_ratio').notNull(),
  imageSize: text('image_size').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ one, many }) => ({
  preferences: one(viewerPreferences, {
    fields: [users.id],
    references: [viewerPreferences.userId],
  }),
  cacheSnapshots: many(cacheSnapshots),
  strategyQueries: many(strategyQueries),
  garageRenders: many(garageRenders),
}));

export const viewerPreferencesRelations = relations(
  viewerPreferences,
  ({ one }) => ({
    user: one(users, {
      fields: [viewerPreferences.userId],
      references: [users.id],
    }),
  })
);

export const cacheSnapshotsRelations = relations(cacheSnapshots, ({ one }) => ({
  user: one(users, {
    fields: [cacheSnapshots.userId],
    references: [users.id],
  }),
}));

export const strategyQueriesRelations = relations(
  strategyQueries,
  ({ one }) => ({
    user: one(users, {
      fields: [strategyQueries.userId],
      references: [users.id],
    }),
  })
);

export const garageRendersRelations = relations(garageRenders, ({ one }) => ({
  user: one(users, {
    fields: [garageRenders.userId],
    references: [users.id],
  }),
}));
