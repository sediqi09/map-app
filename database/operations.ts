import type { SQLiteDatabase } from 'expo-sqlite';
import type { MarkerData, MarkerImage } from '../types';

interface MarkerRow {
  id: number;
  latitude: number;
  longitude: number;
  created_at: string;
  image_count: number;
}

interface MarkerImageRow {
  id: number;
  marker_id: number;
  uri: string;
  created_at: string;
}

export async function addMarker(
  db: SQLiteDatabase,
  latitude: number,
  longitude: number,
): Promise<number> {
  if (
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90 ||
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180
  ) {
    throw new Error('Marker coordinates must be valid latitude and longitude values.');
  }

  const result = await db.runAsync(
    'INSERT INTO markers (latitude, longitude) VALUES (?, ?)',
    latitude,
    longitude,
  );
  return result.lastInsertRowId;
}

export async function deleteMarker(db: SQLiteDatabase, id: number): Promise<void> {
  await db.withTransactionAsync(async () => {
    const result = await db.runAsync('DELETE FROM markers WHERE id = ?', id);
    if (result.changes === 0) {
      throw new Error(`Marker ${id} does not exist.`);
    }
  });
}

export async function getMarkers(db: SQLiteDatabase): Promise<MarkerData[]> {
  const rows = await db.getAllAsync<MarkerRow>(`
    SELECT
      markers.id,
      markers.latitude,
      markers.longitude,
      markers.created_at,
      COUNT(marker_images.id) AS image_count
    FROM markers
    LEFT JOIN marker_images ON marker_images.marker_id = markers.id
    GROUP BY markers.id
    ORDER BY markers.id DESC
  `);

  return rows.map((row) => ({
    id: row.id,
    coordinate: { latitude: row.latitude, longitude: row.longitude },
    title: `Marker ${row.id}`,
    createdAt: row.created_at,
    imageCount: row.image_count,
  }));
}

export async function addImage(
  db: SQLiteDatabase,
  markerId: number,
  uri: string,
): Promise<void> {
  if (!uri.trim()) {
    throw new Error('Image URI cannot be empty.');
  }
  await db.runAsync(
    'INSERT INTO marker_images (marker_id, uri) VALUES (?, ?)',
    markerId,
    uri,
  );
}

export async function deleteImage(db: SQLiteDatabase, id: number): Promise<void> {
  const result = await db.runAsync('DELETE FROM marker_images WHERE id = ?', id);
  if (result.changes === 0) {
    throw new Error(`Image ${id} does not exist.`);
  }
}

export async function getMarkerImages(
  db: SQLiteDatabase,
  markerId: number,
): Promise<MarkerImage[]> {
  const rows = await db.getAllAsync<MarkerImageRow>(
    'SELECT id, marker_id, uri, created_at FROM marker_images WHERE marker_id = ? ORDER BY id DESC',
    markerId,
  );

  return rows.map((row) => ({
    id: row.id,
    markerId: row.marker_id,
    uri: row.uri,
    createdAt: row.created_at,
  }));
}
