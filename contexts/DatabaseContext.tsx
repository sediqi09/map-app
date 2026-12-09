// opens markers.db and provides marker/photo CRUD operations.
// it also tracks intialization and operation status, and handles errors.

import * as SQLite from 'expo-sqlite';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';
import type { MarkerData, MarkerImage } from '../types';
import {
  addImage as insertImage,
  addMarker as insertMarker,
  deleteImage as removeImage,
  deleteMarker as removeMarker,
  getMarkerImages as selectMarkerImages,
  getMarkers as selectMarkers,
} from '../database/operations';
import { initializeDatabase } from '../database/schema';

const DATABASE_NAME = 'markers.db';

interface DatabaseContextValue {
  addMarker: (latitude: number, longitude: number) => Promise<number>;
  deleteMarker: (id: number) => Promise<void>;
  getMarkers: () => Promise<MarkerData[]>;
  addImage: (markerId: number, uri: string) => Promise<void>;
  deleteImage: (id: number) => Promise<void>;
  getMarkerImages: (markerId: number) => Promise<MarkerImage[]>;
  isLoading: boolean;
  isInitialized: boolean;
  error: Error | null;
  clearError: () => void;
  retryInitialization: () => void;
}

const DatabaseContext = createContext<DatabaseContextValue | undefined>(undefined);

function toError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

export function DatabaseProvider({ children }: PropsWithChildren) {
  const [database, setDatabase] = useState<SQLite.SQLiteDatabase | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [activeOperations, setActiveOperations] = useState(0);
  const [error, setError] = useState<Error | null>(null);
  const [initializationAttempt, setInitializationAttempt] = useState(0);
  const operationCount = useRef(0);

  useEffect(() => {
    let cancelled = false;
    let initializationComplete = false;
    let openedDatabase: SQLite.SQLiteDatabase | null = null;

    setDatabase(null);
    setError(null);
    setIsInitializing(true);

    const open = async () => {
      try {
        openedDatabase = await SQLite.openDatabaseAsync(DATABASE_NAME);
        if (cancelled) {
          await openedDatabase.closeAsync();
          openedDatabase = null;
          return;
        }
        await initializeDatabase(openedDatabase);
        initializationComplete = true;
        if (cancelled) {
          await openedDatabase.closeAsync();
          openedDatabase = null;
          return;
        }
        setDatabase(openedDatabase);
      } catch (cause) {
        const initializationError = toError(cause);
        if (openedDatabase) {
          try {
            await openedDatabase.closeAsync();
          } catch (closeError) {
            if (__DEV__) {
              console.error('Could not close the database after initialization failed.', closeError);
            }
          }
          openedDatabase = null;
        }
        if (!cancelled) {
          setError(initializationError);
          console.error('Database initialization failed.', initializationError);
        }
      } finally {
        if (!cancelled) {
          setIsInitializing(false);
        }
      }
    };

    void open();

    return () => {
      cancelled = true;
      if (openedDatabase && initializationComplete) {
        void openedDatabase.closeAsync().catch((closeError: unknown) => {
          if (__DEV__) {
            console.error('Could not close the database connection.', closeError);
          }
        });
      }
    };
  }, [initializationAttempt]);

  const execute = useCallback(
    async <T,>(operation: string, callback: (db: SQLite.SQLiteDatabase) => Promise<T>): Promise<T> => {
      if (!database) {
        throw new Error('The database is not ready.');
      }

      operationCount.current += 1;
      setActiveOperations(operationCount.current);
      setError(null);
      try {
        const result = await callback(database);
        return result;
      } catch (cause) {
        const operationError = toError(cause);
        setError(operationError);
        if (__DEV__) {
          console.error(`Database operation "${operation}" failed.`, operationError);
        }
        throw operationError;
      } finally {
        operationCount.current -= 1;
        setActiveOperations(operationCount.current);
      }
    },
    [database],
  );

  const addMarker = useCallback(
    (latitude: number, longitude: number) =>
      execute('add marker', (db) => insertMarker(db, latitude, longitude)),
    [execute],
  );
  const deleteMarker = useCallback(
    (id: number) => execute('delete marker', (db) => removeMarker(db, id)),
    [execute],
  );
  const getMarkers = useCallback(
    () => execute('get markers', selectMarkers),
    [execute],
  );
  const addImage = useCallback(
    (markerId: number, uri: string) =>
      execute('add image', (db) => insertImage(db, markerId, uri)),
    [execute],
  );
  const deleteImage = useCallback(
    (id: number) => execute('delete image', (db) => removeImage(db, id)),
    [execute],
  );
  const getMarkerImages = useCallback(
    (markerId: number) =>
      execute('get marker images', (db) => selectMarkerImages(db, markerId)),
    [execute],
  );
  const clearError = useCallback(() => setError(null), []);
  const retryInitialization = useCallback(() => {
    setError(null);
    setIsInitializing(true);
    setInitializationAttempt((attempt) => attempt + 1);
  }, []);

  const value = useMemo<DatabaseContextValue>(
    () => ({
      addMarker,
      deleteMarker,
      getMarkers,
      addImage,
      deleteImage,
      getMarkerImages,
      isLoading: isInitializing || activeOperations > 0,
      isInitialized: database !== null,
      error,
      clearError,
      retryInitialization,
    }),
    [
      addMarker,
      deleteMarker,
      getMarkers,
      addImage,
      deleteImage,
      getMarkerImages,
      isInitializing,
      activeOperations,
      database,
      error,
      clearError,
      retryInitialization,
    ],
  );

  return <DatabaseContext.Provider value={value}>{children}</DatabaseContext.Provider>;
}

export function useDatabase(): DatabaseContextValue {
  const context = useContext(DatabaseContext);
  if (!context) {
    throw new Error('useDatabase must be used within a DatabaseProvider.');
  }
  return context;
}
