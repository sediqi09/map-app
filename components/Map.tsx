import { useEffect, useRef, useState } from 'react';
import { Marker, Region } from 'react-native-maps';
// This component wraps react-native-maps 
// and renders every saved marker as an interactive map pin
import MapView from 'react-native-maps';
import { StyleSheet, View } from 'react-native';
import { MarkerData } from '../types';

interface MapProps {
  markers: MarkerData[];
  initialRegion: Region;
  onLongPress: (coordinate: { latitude: number; longitude: number }) => void; // handles long press
  onMarkerPress: (marker: MarkerData) => void; // map readiness
  onReady: () => void;
  showUserLocation: boolean;
  userLocation: { latitude: number; longitude: number } | null; // user location updates
}

export default function Map({
  markers,
  initialRegion,
  onLongPress,
  onMarkerPress,
  onReady,
  showUserLocation,
  userLocation,
}: MapProps) {
  const mapRef = useRef<MapView | null>(null);
  const centeredOnUser = useRef(false);
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    if (!mapReady || !userLocation || centeredOnUser.current) return;
    mapRef.current?.animateToRegion(
      {
        ...userLocation, // center the map on the user's location
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
      },
      500,
    );
    centeredOnUser.current = true;
  }, [mapReady, userLocation]);

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={initialRegion}
        showsUserLocation={showUserLocation}
        showsMyLocationButton={false}
        onLongPress={(event) => onLongPress(event.nativeEvent.coordinate)}
        onMapReady={() => {
          setMapReady(true);
          onReady();
        }}
      >
        {markers.map((marker) => (
          <Marker
            key={marker.id}
            coordinate={marker.coordinate}
            title={marker.title}
            description="Tap to view images"
            onPress={() => onMarkerPress(marker)}
          />
        ))}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },
});
