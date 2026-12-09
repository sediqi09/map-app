// displays a marker's photos in a two-column FlatList with a header and footer
// using Image for previews and confimation dialogs for removal.

import { Alert, FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { MarkerImage } from '../types';

interface ImageListProps {
  images: MarkerImage[];
  onRemove: (id: number) => void;
  header: React.ReactElement;
  footer: React.ReactElement;
}

export default function ImageList({ images, onRemove, header, footer }: ImageListProps) {
  const confirmRemove = (id: number) => {
    Alert.alert('Remove image?', 'This image will be removed from the marker.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => onRemove(id) },
    ]);
  };

  return (
    <FlatList
      data={images}
      keyExtractor={(item) => item.id.toString()}
      numColumns={2}
      style={styles.container}
      contentContainerStyle={styles.content}
      columnWrapperStyle={styles.row}
      ListHeaderComponent={header}
      ListFooterComponent={footer}
      ListEmptyComponent={
        <View style={styles.empty}>
          <Text style={styles.emptyText}>No images yet. Add one for this location.</Text>
        </View>
      }
      renderItem={({ item }) => (
        <View style={styles.imageCard}>
          <Image source={{ uri: item.uri }} style={styles.image} />
          <Pressable
            accessibilityLabel="Remove image"
            style={styles.remove}
            onPress={() => confirmRemove(item.id)}
          >
            <Text style={styles.removeText}>Remove</Text>
          </Pressable>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { paddingBottom: 40 },
  row: { paddingHorizontal: 16, gap: 12 },
  imageCard: {
    flex: 1,
    maxWidth: '50%',
    marginBottom: 12,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#fff',
  },
  image: { width: '100%', height: 150 },
  remove: { paddingVertical: 10, alignItems: 'center', backgroundColor: '#fff1f2' },
  removeText: { color: '#be123c', fontWeight: '700' },
  empty: { alignItems: 'center', marginTop: 64, marginBottom: 64, paddingHorizontal: 24 },
  emptyText: { color: '#64748b', textAlign: 'center' },
});
