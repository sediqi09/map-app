// intitializes the SQLite database and manages its schema version.
// it creates the markers and marker_images tables, enables foreign keys

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SQLiteDatabase } from 'expo-sqlite';

const DATABASE_VERSION = 1; 
const LEGACY_STORAGE_KEY = 'map-app-markers';

interface LegacyImage {
  uri?: unknown;
}

interface LegacyMarker {
  coordinate?: {
    latitude?: unknown;
    longitude?: unknown;
  };
  createdAt?: unknown;
  images?: LegacyImage[];
}

function isValidCoordinate(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function toSqliteDate(value: unknown): string | undefined {
  if (typeof value !== 'number' && typeof value !== 'string') {
    return undefined;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

async function migrateLegacyMarkers(db: SQLiteDatabase, serialized: string | null): Promise<boolean> {
  if (!serialized) {
    return true;
  }

  let legacyMarkers: unknown;
  try {
    legacyMarkers = JSON.parse(serialized);
  } catch (error) {
    console.error('Could not parse previous marker data. The old data was kept unchanged.', error);
    return false;
  }

  if (!Array.isArray(legacyMarkers)) {
    console.error('Previous marker data has an invalid format. The old data was kept unchanged.');
    return false;
  }

  for (const candidate of legacyMarkers as LegacyMarker[]) {
    const latitude = candidate?.coordinate?.latitude;
    const longitude = candidate?.coordinate?.longitude;
    if (
      !isValidCoordinate(latitude) ||
      !isValidCoordinate(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      if (__DEV__) {
        console.warn('Skipping a legacy marker with invalid coordinates.');
      }
      continue;
    }

    const createdAt = toSqliteDate(candidate.createdAt);
    const markerResult = createdAt
      ? await db.runAsync(
          'INSERT INTO markers (latitude, longitude, created_at) VALUES (?, ?, ?)',
          latitude,
          longitude,
          createdAt,
        )
      : await db.runAsync(
          'INSERT INTO markers (latitude, longitude) VALUES (?, ?)',
          latitude,
          longitude,
        );

    const markerId = markerResult.lastInsertRowId;
    for (const image of Array.isArray(candidate.images) ? candidate.images : []) {
      if (typeof image?.uri !== 'string' || image.uri.length === 0) {
        continue;
      }
      await db.runAsync(
        'INSERT INTO marker_images (marker_id, uri) VALUES (?, ?)',
        markerId,
        image.uri,
      );
    }
  }
  return true;
}

export async function initializeDatabase(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');

  const versionRow = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const currentVersion = versionRow?.user_version ?? 0;
  if (currentVersion > DATABASE_VERSION) {
    throw new Error(
      `Database version ${currentVersion} is newer than this app supports (${DATABASE_VERSION}).`,
    );
  }
  if (currentVersion === DATABASE_VERSION) {
    return;
  }

  let legacyData: string | null = null;
  let canAccessLegacyStorage = true;
  try {
    legacyData = await AsyncStorage.getItem(LEGACY_STORAGE_KEY);
  } catch (error) {
    canAccessLegacyStorage = false;
    console.warn('Could not read old marker storage; continuing with the SQLite database.', error);
  }

  let legacyDataMigrated = false;
  await db.withTransactionAsync(async () => {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS markers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        latitude REAL NOT NULL,
        longitude REAL NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS marker_images (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        marker_id INTEGER NOT NULL,
        uri TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (marker_id) REFERENCES markers (id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS marker_images_marker_id_idx
      ON marker_images (marker_id);
    `);

    legacyDataMigrated = await migrateLegacyMarkers(db, legacyData);
    await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION}`);
  });

  if (canAccessLegacyStorage && legacyData !== null && legacyDataMigrated) {
    try {
      await AsyncStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch (error) {
      if (__DEV__) {
        console.warn('SQLite migration succeeded, but old marker data could not be cleaned up.', error);
      }
    }
  }

  if (__DEV__) {
    console.info(`SQLite database initialized at schema version ${DATABASE_VERSION}.`);
  }
}
