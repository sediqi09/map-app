import { Marker, Region } from 'react-native-maps';
import MapView from 'react-native-maps';
import { StyleSheet, View } from 'react-native';
import { MarkerData } from '../types';

interface MapProps {
  markers: MarkerData[];
  initialRegion: Region;
  onLongPress: (coordinate: { latitude: number; longitude: number }) => void;
  onMarkerPress: (marker: MarkerData) => void;
  onReady: () => void;
}

export default function Map({
  markers,
  initialRegion,
  onLongPress,
  onMarkerPress,
  onReady,
}: MapProps) {
  return (
    <View style={styles.container}>
      <MapView
        style={styles.map}
        initialRegion={initialRegion}
        onLongPress={(event) => onLongPress(event.nativeEvent.coordinate)}
        onMapReady={onReady}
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
