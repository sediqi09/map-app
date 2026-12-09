// centeralizes location and notification services
// manages foreground GPS updates, background geofencing

import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { MarkerData } from '../types';
import { proximityNotifications } from './proximity';
import { LOCATION_GEOFENCE_TASK } from './tasks';

let geofenceOperationQueue: Promise<void> = Promise.resolve();

function enqueueGeofenceOperation(operation: () => Promise<void>): Promise<void> {
  const result = geofenceOperationQueue.then(operation, operation);
  geofenceOperationQueue = result.catch(() => {});
  return result;
}

export interface LocationState {
  location: Location.LocationObject | null;
  errorMsg: string | null;
}

export async function requestLocationPermission(): Promise<void> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (permission.status !== 'granted') {
    throw new Error('Location permission was not granted. Enable it in Settings to use GPS.');
  }

  const servicesEnabled = await Location.hasServicesEnabledAsync();
  if (!servicesEnabled) {
    throw new Error('Location Services are turned off. Enable them in your device settings.');
  }
}

export async function requestNotificationPermission(): Promise<void> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('marker-proximity', {
      name: 'Nearby saved places',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#2563eb',
    });
  }

  const existingPermission = await Notifications.getPermissionsAsync();
  if (existingPermission.granted) {
    return;
  }

  const permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Notification permission was not granted. Enable notifications in Settings.');
  }
}

export async function getCurrentLocation(): Promise<Location.LocationObject> {
  return Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
    mayShowUserSettingsDialog: true,
  });
}

export async function watchCurrentLocation(
  onLocation: (location: Location.LocationObject) => void,
  onError: (message: string) => void,
): Promise<Location.LocationSubscription> {
  return Location.watchPositionAsync(
    {
      accuracy: Location.Accuracy.Balanced,
      timeInterval: 5000,
      distanceInterval: 5,
    },
    onLocation,
    onError,
  );
}

export async function requestBackgroundLocationPermission(): Promise<void> {
  if (Platform.OS === 'web') {
    throw new Error('Background location alerts are only available on iOS and Android.');
  }

  const backgroundPermission = await Location.requestBackgroundPermissionsAsync();
  if (backgroundPermission.status !== 'granted') {
    throw new Error('Background location permission was not granted.');
  }
}

export function syncBackgroundGeofences(markers: MarkerData[]): Promise<void> {
  if (Platform.OS === 'web') return Promise.resolve();
  return enqueueGeofenceOperation(async () => {
    const limit = Platform.OS === 'ios' ? 20 : 100;
    const regions = markers.slice(0, limit).map((marker) => ({
      identifier: marker.id.toString(),
      latitude: marker.coordinate.latitude,
      longitude: marker.coordinate.longitude,
      radius: 100,
      notifyOnEnter: true,
      notifyOnExit: true,
    }));

    if (regions.length === 0) {
      if (await Location.hasStartedGeofencingAsync(LOCATION_GEOFENCE_TASK)) {
        await Location.stopGeofencingAsync(LOCATION_GEOFENCE_TASK);
      }
      return;
    }

    await Location.startGeofencingAsync(LOCATION_GEOFENCE_TASK, regions);
  });
}

export function stopBackgroundGeofencing(): Promise<void> {
  if (Platform.OS === 'web') return Promise.resolve();
  return enqueueGeofenceOperation(async () => {
    if (await Location.hasStartedGeofencingAsync(LOCATION_GEOFENCE_TASK)) {
      await Location.stopGeofencingAsync(LOCATION_GEOFENCE_TASK);
    }
  });
}

export { proximityNotifications };
