import { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { ActivityIndicator, Alert, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import Map from '../components/Map';
import MarkerList from '../components/MarkerList';
import { addMarker, loadMarkers, subscribeMarkers } from '../store';
import { MarkerData } from '../types';

export default function MapScreen() {
  const router = useRouter();
  const [markers, setMarkers] = useState<MarkerData[]>([]);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState(false);

  useEffect(() => {
    void loadMarkers();
    const unsubscribe = subscribeMarkers(setMarkers);
    const timeout = setTimeout(() => {
      if (!mapReady) setMapError(true);
    }, 12000);
    return () => {
      unsubscribe();
      clearTimeout(timeout);
    };
  }, []);

  const createMarker = (coordinate: { latitude: number; longitude: number }) => {
    const marker: MarkerData = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      coordinate,
      title: `Marker ${markers.length + 1}`,
      createdAt: Date.now(),
      images: [],
    };
    addMarker(marker);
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
        initialRegion={{
          latitude: 58.0075,
          longitude: 56.1867,
          latitudeDelta: 0.08,
          longitudeDelta: 0.08,
        }}
        onLongPress={createMarker}
        onMarkerPress={openMarker}
        onReady={() => setMapReady(true)}
      />
      {!mapReady && (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color="#2563eb" />
          <Text style={styles.loadingText}>Loading map...</Text>
        </View>
      )}
      {mapError && (
        <View style={styles.error}>
          <Text style={styles.errorText}>The map could not load. Check your connection and try again.</Text>
        </View>
      )}
      {mapReady && !mapError && <MarkerList markers={markers} />}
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
  errorText: { color: '#9f1239', textAlign: 'center', fontWeight: '600' },
});
