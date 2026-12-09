// this file defines the background geofence
// it reads the relevant marker from SQLite, sends notification on entry, or dismisses on exit.

import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';
import { getMarkers } from '../database/operations';
import { proximityNotifications } from './proximity';

export const LOCATION_GEOFENCE_TASK = 'map-app-marker-geofence';

interface GeofenceTaskData {
  eventType: Location.LocationGeofencingEventType;
  region: Location.LocationRegion;
}

if (Platform.OS !== 'web' && !TaskManager.isTaskDefined(LOCATION_GEOFENCE_TASK)) {
  TaskManager.defineTask<GeofenceTaskData>(
    LOCATION_GEOFENCE_TASK,
    async ({ data, error }) => {
      if (error) {
        console.error('Background marker geofence failed.', error);
        return;
      }
      if (!data || !data.region?.identifier) {
        console.error('Background marker geofence returned invalid event data.');
        return;
      }

      const markerId = Number(data.region.identifier);
      if (!Number.isSafeInteger(markerId) || markerId < 1) {
        console.error('Background marker geofence returned an invalid marker ID.');
        return;
      }

      try {
        await proximityNotifications.restorePresentedNotifications();
        if (data.eventType === Location.GeofencingEventType.Enter) {
          const database = await SQLite.openDatabaseAsync('markers.db');
          try {
            const markers = await getMarkers(database);
            const marker = markers.find((item) => item.id === markerId);
            if (marker) {
              await proximityNotifications.enterZone(marker);
            }
          } finally {
            await database.closeAsync();
          }
        } else if (data.eventType === Location.GeofencingEventType.Exit) {
          await proximityNotifications.leaveZone(markerId);
        }
      } catch (taskError) {
        console.error('Could not process background marker geofence.', taskError);
      }
    },
  );
}
