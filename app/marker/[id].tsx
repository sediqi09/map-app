import { useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import ImageList from '../../components/ImageList';
import { getMarker, removeMarker, subscribeMarkers, updateMarker } from '../../store';
import { MarkerData } from '../../types';

export default function MarkerDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [marker, setMarker] = useState<MarkerData | undefined>(() => getMarker(id));
  const [picking, setPicking] = useState(false);

  useEffect(() => {
    return subscribeMarkers((markers) => setMarker(markers.find((item) => item.id === id)));
  }, [id]);

  if (!marker) {
    return (
      <View style={styles.center}>
        <Text style={styles.missing}>Marker not found</Text>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backText}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  const addImage = async () => {
    try {
      setPicking(true);
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permission required', 'Please allow photo access to add images.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        updateMarker(marker.id, {
          images: [
            ...marker.images,
            {
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
              uri: result.assets[0].uri,
              createdAt: Date.now(),
            },
          ],
        });
      }
    } catch {
      Alert.alert('Image selection error', 'Could not open or process the selected image.');
    } finally {
      setPicking(false);
    }
  };

  const removeImage = (imageId: string) => {
    updateMarker(marker.id, { images: marker.images.filter((image) => image.id !== imageId) });
  };

  const confirmDeleteMarker = () => {
    Alert.alert('Delete marker?', 'This will also remove all associated images.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          removeMarker(marker.id);
          router.back();
        },
      },
    ]);
  };

  return (
    <ImageList
      images={marker.images}
      onRemove={removeImage}
      header={
        <View>
          <View style={styles.locationCard}>
            <Text style={styles.title}>{marker.title}</Text>
            <Text style={styles.label}>Latitude</Text>
            <Text style={styles.value}>{marker.coordinate.latitude.toFixed(6)}</Text>
            <Text style={styles.label}>Longitude</Text>
            <Text style={styles.value}>{marker.coordinate.longitude.toFixed(6)}</Text>
            <Pressable style={styles.addButton} disabled={picking} onPress={addImage}>
              {picking ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.addText}>+ Add Image</Text>
              )}
            </Pressable>
          </View>
          <Text style={styles.sectionTitle}>Images ({marker.images.length})</Text>
        </View>
      }
      footer={
        <Pressable style={styles.deleteButton} onPress={confirmDeleteMarker}>
          <Text style={styles.deleteText}>Delete Marker</Text>
        </Pressable>
      }
    />
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f8fafc' },
  missing: { color: '#475569', fontSize: 16, marginBottom: 16 },
  backButton: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10, backgroundColor: '#2563eb' },
  backText: { color: '#fff', fontWeight: '700' },
  locationCard: {
    margin: 16,
    padding: 18,
    borderRadius: 16,
    backgroundColor: '#fff',
  },
  title: { marginBottom: 14, color: '#0f172a', fontSize: 22, fontWeight: '800' },
  label: { marginTop: 8, color: '#64748b', fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  value: { color: '#1e293b', fontSize: 16 },
  addButton: {
    marginTop: 18,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: '#2563eb',
  },
  addText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  sectionTitle: { marginHorizontal: 16, color: '#0f172a', fontSize: 18, fontWeight: '800' },
  deleteButton: {
    marginHorizontal: 16,
    marginTop: 8,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  deleteText: { color: '#be123c', fontWeight: '700' },
});
