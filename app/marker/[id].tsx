import { useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import ImageList from '../../components/ImageList';
import { useDatabase } from '../../contexts/DatabaseContext';
import type { MarkerData, MarkerImage, MarkerParams } from '../../types';

export default function MarkerDetailsScreen() {
  const { id } = useLocalSearchParams<MarkerParams>();
  const markerId = Number(id); // reads the marker ID from expo router 
  const { // and loads the marker coordinates and images from SQlite
    addImage: addImageToMarker, // add or remove images from the marker
    deleteImage,
    deleteMarker, // delete the marker and all associated images
    getMarkers,
    getMarkerImages,
    isInitialized,
    isLoading,
    error: databaseError,
    retryInitialization,
  } = useDatabase();
  const [marker, setMarker] = useState<MarkerData | null>(null);
  const [images, setImages] = useState<MarkerImage[]>([]);
  const [picking, setPicking] = useState(false);
  const [loadingMarker, setLoadingMarker] = useState(true);
  const [screenError, setScreenError] = useState<string | null>(null);

  useEffect(() => {
    if (!isInitialized || !Number.isSafeInteger(markerId) || markerId < 1) {
      setLoadingMarker(false);
      return;
    }

    let active = true;
    setLoadingMarker(true);
    setScreenError(null);
    Promise.all([getMarkers(), getMarkerImages(markerId)])
      .then(([markers, markerImages]) => {
        if (!active) return;
        const foundMarker = markers.find((item) => item.id === markerId) ?? null;
        setMarker(foundMarker);
        setImages(markerImages);
        if (!foundMarker) {
          setScreenError('Marker not found.');
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setScreenError(cause instanceof Error ? cause.message : 'Could not load marker details.');
        }
      })
      .finally(() => {
        if (active) setLoadingMarker(false);
      });

    return () => {
      active = false;
    };
  }, [getMarkerImages, getMarkers, isInitialized, markerId]);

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
        await addImageToMarker(markerId, result.assets[0].uri);
        setImages(await getMarkerImages(markerId));
      }
    } catch (cause) {
      Alert.alert(
        'Image selection error',
        cause instanceof Error ? cause.message : 'Could not open or save the selected image.',
      );
    } finally {
      setPicking(false);
    }
  };

  const removeImage = (imageId: number) => {
    void deleteImage(imageId)
      .then(() => getMarkerImages(markerId))
      .then(setImages)
      .catch((cause: unknown) => {
        Alert.alert(
          'Could not remove image',
          cause instanceof Error ? cause.message : 'The image could not be removed.',
        );
      });
  };

  const confirmDeleteMarker = () => {
    Alert.alert('Delete marker?', 'This will also remove all associated images.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void deleteMarker(markerId)
            .then(() => router.back())
            .catch((cause: unknown) => {
              Alert.alert(
                'Could not delete marker',
                cause instanceof Error ? cause.message : 'The marker could not be deleted.',
              );
            });
        },
      },
    ]);
  };

  if (!isInitialized) {
    return (
      <View style={styles.center}>
        {databaseError ? (
          <>
            <Text style={styles.missing}>Could not open the local database.</Text>
            <Text style={styles.errorText}>{databaseError.message}</Text>
            <Pressable style={styles.backButton} onPress={retryInitialization}>
              <Text style={styles.backText}>Try Again</Text>
            </Pressable>
          </>
        ) : (
          <>
            <ActivityIndicator size="large" color="#2563eb" />
            <Text style={styles.loadingText}>Opening local database...</Text>
          </>
        )}
      </View>
    );
  }

  if (loadingMarker) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#2563eb" />
        <Text style={styles.loadingText}>Loading marker...</Text>
      </View>
    );
  }

  if (!marker) {
    return (
      <View style={styles.center}>
        <Text style={styles.missing}>{screenError ?? 'Marker not found.'}</Text>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backText}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ImageList
      images={images}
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
          <Text style={styles.sectionTitle}>Images ({images.length})</Text>
        </View>
      }
      footer={
        <View>
          {(screenError || databaseError) && (
            <Text style={styles.errorText}>{screenError ?? databaseError?.message}</Text>
          )}
          <Pressable style={styles.deleteButton} onPress={confirmDeleteMarker} disabled={isLoading}>
            <Text style={styles.deleteText}>Delete Marker</Text>
          </Pressable>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f8fafc' },
  missing: { color: '#475569', fontSize: 16, marginBottom: 16, textAlign: 'center' },
  loadingText: { marginTop: 10, color: '#475569' },
  errorText: { marginHorizontal: 16, marginTop: 8, color: '#be123c', textAlign: 'center' },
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
