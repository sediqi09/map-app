import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import * as Location from 'expo-location';
import {
  AppState,
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import Map from '../components/Map';
import MarkerList from '../components/MarkerList';
import { useDatabase } from '../contexts/DatabaseContext';
import {
  getCurrentLocation,
  proximityNotifications,
  requestBackgroundLocationPermission,
  requestLocationPermission,
  requestNotificationPermission,
  stopBackgroundGeofencing,
  syncBackgroundGeofences,
  watchCurrentLocation,
} from '../services/location';
import { LOCATION_GEOFENCE_TASK } from '../services/tasks';
import type { MarkerData } from '../types';

export default function MapScreen() {
  const router = useRouter();
  const {
    addMarker,
    getMarkers,
    isInitialized,
    error: databaseError,
    retryInitialization,
  } = useDatabase();
  const [markers, setMarkers] = useState<MarkerData[]>([]);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState(false);
  const [markersError, setMarkersError] = useState<string | null>(null);
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [locationPermissionGranted, setLocationPermissionGranted] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [notificationError, setNotificationError] = useState<string | null>(null);
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [backgroundEnabled, setBackgroundEnabled] = useState(false);
  const [backgroundBusy, setBackgroundBusy] = useState(false);
  const [backgroundError, setBackgroundError] = useState<string | null>(null);
  const [geofenceWarning, setGeofenceWarning] = useState<string | null>(null);
  const markersRef = useRef(markers);
  const locationRef = useRef<Location.LocationObject | null>(null);
  const notificationPermissionRef = useRef(false);

  const refreshMarkers = useCallback(async () => {
    try {
      const currentMarkers = await getMarkers();
      markersRef.current = currentMarkers;
      setMarkers(currentMarkers);
      if (locationRef.current && notificationPermissionRef.current) {
        await proximityNotifications.evaluateLocation(
          locationRef.current.coords.latitude,
          locationRef.current.coords.longitude,
          currentMarkers,
        );
      }
      setMarkersError(null);
    } catch (error) {
      setMarkersError(error instanceof Error ? error.message : 'Could not load markers.');
    }
  }, [getMarkers]);

  useFocusEffect(
    useCallback(() => {
      if (isInitialized) {
        void refreshMarkers();
      }
    }, [isInitialized, refreshMarkers]),
  );

  useEffect(() => {
    if (mapReady) {
      setMapError(false);
      return;
    }
    const timeout = setTimeout(() => setMapError(true), 12000);
    return () => clearTimeout(timeout);
  }, [mapReady]);

  useEffect(() => {
    markersRef.current = markers;
  }, [markers]);

  useEffect(() => {
    let cancelled = false;
    let starting = false;
    let locationSubscription: Location.LocationSubscription | null = null;

    const handleLocation = (nextLocation: Location.LocationObject) => {
      if (cancelled) return;
      setLocation(nextLocation);
      locationRef.current = nextLocation;
      setLocationError(null);

      if (notificationPermissionRef.current) {
        void proximityNotifications
          .evaluateLocation(
            nextLocation.coords.latitude,
            nextLocation.coords.longitude,
            markersRef.current,
          )
          .catch((error: unknown) => {
            setNotificationError(
              error instanceof Error ? error.message : 'Could not send a nearby-place notification.',
            );
          });
      }
    };

    const startTracking = async () => {
      if (cancelled || starting || locationSubscription) return;
      starting = true;
      try {
        await requestLocationPermission();
        if (cancelled) return;
        setLocationPermissionGranted(true);

        try {
          await requestNotificationPermission();
          if (cancelled) return;
          notificationPermissionRef.current = true;
          setNotificationsEnabled(true);
          setNotificationError(null);
          await proximityNotifications.restorePresentedNotifications();
        } catch (error) {
          if (cancelled) return;
          notificationPermissionRef.current = false;
          setNotificationsEnabled(false);
          setNotificationError(
            error instanceof Error ? error.message : 'Notifications are unavailable.',
          );
        }

        const lastKnownLocation = await Location.getLastKnownPositionAsync({
          maxAge: 60_000,
          requiredAccuracy: 500,
        });
        if (lastKnownLocation) handleLocation(lastKnownLocation);

        const currentLocation = await getCurrentLocation();
        handleLocation(currentLocation);
        if (cancelled || AppState.currentState !== 'active') return;

        const subscription = await watchCurrentLocation(
          handleLocation,
          (message) => {
            if (!cancelled) setLocationError(`GPS update failed: ${message}`);
          },
        );
        if (cancelled || AppState.currentState !== 'active') {
          subscription.remove();
        } else {
          locationSubscription = subscription;
        }
      } catch (error) {
        if (cancelled) return;
        setLocationPermissionGranted(false);
        setLocationError(error instanceof Error ? error.message : 'Could not access device location.');
      } finally {
        starting = false;
      }
    };

    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void startTracking();
      } else {
        locationSubscription?.remove();
        locationSubscription = null;
      }
    });

    void startTracking();

    return () => {
      cancelled = true;
      locationSubscription?.remove();
      appStateSubscription.remove();
    };
  }, []);

  useEffect(() => {
    if (!isInitialized || Platform.OS === 'web') return;
    let cancelled = false;
    void Location.hasStartedGeofencingAsync(LOCATION_GEOFENCE_TASK)
      .then((started) => {
        if (started && !cancelled) setBackgroundEnabled(true);
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setBackgroundError(
            error instanceof Error ? error.message : 'Could not check background location status.',
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isInitialized]);

  useEffect(() => {
    if (!backgroundEnabled || !isInitialized) return;
    let cancelled = false;
    const limit = Platform.OS === 'ios' ? 20 : 100;
    setGeofenceWarning(
      markers.length > limit
        ? `Background alerts support up to ${limit} markers on this device.`
        : null,
    );
    void syncBackgroundGeofences(markers).catch((error: unknown) => {
      if (!cancelled) {
        setBackgroundError(
          error instanceof Error ? error.message : 'Could not update background alerts.',
        );
      }
    });
    return () => {
      cancelled = true;
    };
  }, [backgroundEnabled, isInitialized, markers]);

  const createMarker = async (coordinate: { latitude: number; longitude: number }) => {
    try {
      await addMarker(coordinate.latitude, coordinate.longitude);
      await refreshMarkers();
    } catch (error) {
      Alert.alert(
        'Could not add marker',
        error instanceof Error ? error.message : 'The marker could not be saved.',
      );
    }
  };

  const enableBackgroundAlerts = async () => {
    setBackgroundBusy(true);
    setBackgroundError(null);
    try {
      if (!notificationPermissionRef.current) {
        await requestNotificationPermission();
        notificationPermissionRef.current = true;
        setNotificationsEnabled(true);
        setNotificationError(null);
        await proximityNotifications.restorePresentedNotifications();
      }
      await requestBackgroundLocationPermission();
      setBackgroundEnabled(true);
      await syncBackgroundGeofences(markers);
    } catch (error) {
      setBackgroundError(error instanceof Error ? error.message : 'Could not enable background alerts.');
    } finally {
      setBackgroundBusy(false);
    }
  };

  const disableBackgroundAlerts = async () => {
    setBackgroundBusy(true);
    setBackgroundError(null);
    try {
      await stopBackgroundGeofencing();
      setBackgroundEnabled(false);
    } catch (error) {
      setBackgroundError(error instanceof Error ? error.message : 'Could not disable background alerts.');
    } finally {
      setBackgroundBusy(false);
    }
  };

  const openAppSettings = () => {
    void Linking.openSettings().catch((error: unknown) => {
      Alert.alert(
        'Could not open Settings',
        error instanceof Error ? error.message : 'Open the app settings manually to update permissions.',
      );
    });
  };

  const openMarker = (marker: MarkerData) => {
    try {
      router.push(`/marker/${marker.id}`);
    } catch {
      Alert.alert('Navigation error', 'Could not open the marker details.');
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <Map
        markers={markers}
        initialRegion={{ // region perm
          latitude: 58.0075,
          longitude: 56.1867,
          latitudeDelta: 0.08,
          longitudeDelta: 0.08,
        }}
        onLongPress={createMarker}
        onMarkerPress={openMarker}
        onReady={() => setMapReady(true)}
        showUserLocation={locationPermissionGranted}
        userLocation={
          location
            ? {
                latitude: location.coords.latitude,
                longitude: location.coords.longitude,
              }
            : null
        }
      />
      <View style={styles.locationPanel}>
        <Text style={styles.locationTitle}>My location</Text>
        {location ? (
          <Text style={styles.locationText}>
            {location.coords.latitude.toFixed(5)}, {location.coords.longitude.toFixed(5)}
            {typeof location.coords.accuracy === 'number'
              ? `  ·  ±${Math.round(location.coords.accuracy)} m`
              : ''}
          </Text>
        ) : (
          <Text style={locationError ? styles.locationError : styles.locationText}>
            {locationError ?? 'Waiting for GPS...'}
          </Text>
        )}
        {locationError && (
          <Pressable onPress={openAppSettings}>
            <Text style={styles.settingsLink}>Check location settings</Text>
          </Pressable>
        )}
        {notificationError && <Text style={styles.locationError}>{notificationError}</Text>}
        {notificationError && (
          <Pressable onPress={openAppSettings}>
            <Text style={styles.settingsLink}>Check notification settings</Text>
          </Pressable>
        )}
        {!backgroundEnabled && notificationsEnabled && Platform.OS !== 'web' && (
          <Pressable
            style={styles.backgroundButton}
            onPress={enableBackgroundAlerts}
            disabled={backgroundBusy}
          >
            {backgroundBusy ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.backgroundButtonText}>Enable background alerts</Text>
            )}
          </Pressable>
        )}
        {!backgroundEnabled && notificationsEnabled && Platform.OS === 'ios' && (
          <Text style={styles.backgroundNote}>
            Background alerts on iPhone require an installed development build, not Expo Go.
          </Text>
        )}
        {backgroundEnabled && (
          <Pressable
            style={styles.backgroundButton}
            onPress={disableBackgroundAlerts}
            disabled={backgroundBusy}
          >
            <Text style={styles.backgroundButtonText}>
              {backgroundBusy ? 'Updating...' : 'Background alerts on · Turn off'}
            </Text>
          </Pressable>
        )}
        {backgroundError && <Text style={styles.locationError}>{backgroundError}</Text>}
        {geofenceWarning && <Text style={styles.locationError}>{geofenceWarning}</Text>}
      </View>
      {!isInitialized && !databaseError && (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color="#2563eb" />
          <Text style={styles.loadingText}>Preparing local database...</Text>
        </View>
      )}
      {!isInitialized && databaseError && (
        <View style={styles.databaseError}>
          <Text style={styles.databaseErrorTitle}>Could not open the local database</Text>
          <Text style={styles.databaseErrorText}>{databaseError.message}</Text>
          <Pressable style={styles.retryButton} onPress={retryInitialization}>
            <Text style={styles.retryText}>Try Again</Text>
          </Pressable>
        </View>
      )}
      {mapReady && mapError && (
        <View style={[styles.error, styles.mapError]}>
          <Text style={styles.errorText}>The map could not load. Check your connection and try again.</Text>
        </View>
      )}
      {isInitialized && markersError && (
        <View style={styles.error}>
          <Text style={styles.errorText}>{markersError}</Text>
          <Pressable onPress={() => void refreshMarkers()}>
            <Text style={styles.retryInline}>Try again</Text>
          </Pressable>
        </View>
      )}
      {isInitialized && mapReady && !mapError && <MarkerList markers={markers} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#e2e8f0' },
  loading: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e2e8f0',
  },
  loadingText: { marginTop: 10, color: '#475569' },
  error: {
    position: 'absolute',
    top: 50,
    left: 16,
    right: 16,
    padding: 14,
    borderRadius: 12,
    backgroundColor: '#fff1f2',
  },
  mapError: { top: 220 },
  errorText: { color: '#9f1239', textAlign: 'center', fontWeight: '600' },
  locationPanel: {
    position: 'absolute',
    top: 50,
    left: 16,
    right: 16,
    padding: 14,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,.96)',
  },
  locationTitle: { color: '#0f172a', fontWeight: '800' },
  locationText: { marginTop: 4, color: '#475569', fontSize: 13 },
  locationError: { marginTop: 6, color: '#be123c', fontSize: 12 },
  settingsLink: { marginTop: 5, color: '#1d4ed8', fontSize: 12, fontWeight: '700' },
  backgroundNote: { marginTop: 6, color: '#64748b', fontSize: 11 },
  backgroundButton: {
    alignSelf: 'flex-start',
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: '#2563eb',
  },
  backgroundButtonText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  databaseError: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: 'rgba(248,250,252,.96)',
  },
  databaseErrorTitle: { color: '#9f1239', fontSize: 18, fontWeight: '800', textAlign: 'center' },
  databaseErrorText: { marginTop: 8, color: '#475569', textAlign: 'center' },
  retryButton: { marginTop: 16, paddingHorizontal: 18, paddingVertical: 11, borderRadius: 10, backgroundColor: '#2563eb' },
  retryText: { color: '#fff', fontWeight: '700' },
  retryInline: { marginTop: 8, color: '#9f1239', textAlign: 'center', fontWeight: '700' },
});
