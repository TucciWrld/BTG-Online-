import { desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  cacheSnapshots,
  garageRenders,
  strategyQueries,
  users,
  viewerPreferences,
} from './schema.ts';

export interface ViewerPreferencesInput {
  targetUrl?: string;
  dataSaverMode: boolean;
  autoLockLandscape: boolean;
  ramPreloadEnabled: boolean;
  vramWarmupEnabled: boolean;
}

export interface CacheSnapshotInput {
  targetUrl: string;
  cachedAssetsCount: number;
  cachedBytes: number;
  ramBytes: number;
  vramTexturesWarmed: number;
  loadDurationMs: number;
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string | null
) {
  try {
    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName ?? null,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          displayName: displayName ?? null,
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Database query failed. Please try again later.', {
      cause: error,
    });
  }
}

export async function getUserPreferences(uid: string) {
  try {
    const rows = await db
      .select({
        targetUrl: viewerPreferences.targetUrl,
        dataSaverMode: viewerPreferences.dataSaverMode,
        autoLockLandscape: viewerPreferences.autoLockLandscape,
        ramPreloadEnabled: viewerPreferences.ramPreloadEnabled,
        vramWarmupEnabled: viewerPreferences.vramWarmupEnabled,
        updatedAt: viewerPreferences.updatedAt,
      })
      .from(viewerPreferences)
      .innerJoin(users, eq(viewerPreferences.userId, users.id))
      .where(eq(users.uid, uid))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Failed to read viewer preferences:', error);
    throw new Error('Database query failed. Please try again later.', {
      cause: error,
    });
  }
}

export async function upsertUserPreferences(
  userId: number,
  input: ViewerPreferencesInput
) {
  try {
    const rows = await db
      .insert(viewerPreferences)
      .values({
        userId,
        targetUrl:
          input.targetUrl || 'https://tucciwrld.github.io/Uga-Hot-Wheels-Play/',
        dataSaverMode: input.dataSaverMode,
        autoLockLandscape: input.autoLockLandscape,
        ramPreloadEnabled: input.ramPreloadEnabled,
        vramWarmupEnabled: input.vramWarmupEnabled,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: viewerPreferences.userId,
        set: {
          targetUrl:
            input.targetUrl ||
            'https://tucciwrld.github.io/Uga-Hot-Wheels-Play/',
          dataSaverMode: input.dataSaverMode,
          autoLockLandscape: input.autoLockLandscape,
          ramPreloadEnabled: input.ramPreloadEnabled,
          vramWarmupEnabled: input.vramWarmupEnabled,
          updatedAt: new Date(),
        },
      })
      .returning();
    return rows[0];
  } catch (error) {
    console.error('Failed to upsert viewer preferences:', error);
    throw new Error('Database query failed. Please try again later.', {
      cause: error,
    });
  }
}

export async function recordCacheSnapshot(
  userId: number,
  input: CacheSnapshotInput
) {
  try {
    const rows = await db
      .insert(cacheSnapshots)
      .values({
        userId,
        targetUrl: input.targetUrl,
        cachedAssetsCount: input.cachedAssetsCount,
        cachedBytes: input.cachedBytes,
        ramBytes: input.ramBytes,
        vramTexturesWarmed: input.vramTexturesWarmed,
        loadDurationMs: input.loadDurationMs,
      })
      .returning();
    return rows[0];
  } catch (error) {
    console.error('Failed to record cache snapshot:', error);
    throw new Error('Database query failed. Please try again later.', {
      cause: error,
    });
  }
}

export async function getRecentCacheSnapshots(uid: string) {
  try {
    return await db
      .select({
        id: cacheSnapshots.id,
        targetUrl: cacheSnapshots.targetUrl,
        cachedAssetsCount: cacheSnapshots.cachedAssetsCount,
        cachedBytes: cacheSnapshots.cachedBytes,
        ramBytes: cacheSnapshots.ramBytes,
        vramTexturesWarmed: cacheSnapshots.vramTexturesWarmed,
        loadDurationMs: cacheSnapshots.loadDurationMs,
        createdAt: cacheSnapshots.createdAt,
      })
      .from(cacheSnapshots)
      .innerJoin(users, eq(cacheSnapshots.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(cacheSnapshots.createdAt))
      .limit(8);
  } catch (error) {
    console.error('Failed to read cache snapshots:', error);
    throw new Error('Database query failed. Please try again later.', {
      cause: error,
    });
  }
}

export async function saveStrategyQuery(
  userId: number,
  prompt: string,
  answer: string,
  thinkingSummary: string | null
) {
  try {
    const rows = await db
      .insert(strategyQueries)
      .values({
        userId,
        prompt,
        answer,
        thinkingSummary,
      })
      .returning();
    return rows[0];
  } catch (error) {
    console.error('Failed to save strategy query:', error);
    throw new Error('Database query failed. Please try again later.', {
      cause: error,
    });
  }
}

export async function getRecentStrategyQueries(uid: string) {
  try {
    return await db
      .select({
        id: strategyQueries.id,
        prompt: strategyQueries.prompt,
        answer: strategyQueries.answer,
        thinkingSummary: strategyQueries.thinkingSummary,
        createdAt: strategyQueries.createdAt,
      })
      .from(strategyQueries)
      .innerJoin(users, eq(strategyQueries.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(strategyQueries.createdAt))
      .limit(12);
  } catch (error) {
    console.error('Failed to read strategy queries:', error);
    throw new Error('Database query failed. Please try again later.', {
      cause: error,
    });
  }
}

export async function saveGarageRender(
  userId: number,
  prompt: string,
  aspectRatio: string,
  imageSize: string
) {
  try {
    const rows = await db
      .insert(garageRenders)
      .values({
        userId,
        prompt,
        aspectRatio,
        imageSize,
      })
      .returning();
    return rows[0];
  } catch (error) {
    console.error('Failed to save garage render metadata:', error);
    throw new Error('Database query failed. Please try again later.', {
      cause: error,
    });
  }
}

export async function getRecentGarageRenders(uid: string) {
  try {
    return await db
      .select({
        id: garageRenders.id,
        prompt: garageRenders.prompt,
        aspectRatio: garageRenders.aspectRatio,
        imageSize: garageRenders.imageSize,
        createdAt: garageRenders.createdAt,
      })
      .from(garageRenders)
      .innerJoin(users, eq(garageRenders.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(garageRenders.createdAt))
      .limit(16);
  } catch (error) {
    console.error('Failed to read garage renders:', error);
    throw new Error('Database query failed. Please try again later.', {
      cause: error,
    });
  }
}
