import { useRouter } from 'expo-router';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { MarkerData } from '../types';

export default function MarkerList({ markers }: { markers: MarkerData[] }) {
  const router = useRouter();

  if (markers.length === 0) return null;

  return (
    <View style={styles.panel} pointerEvents="box-none">
      <Text style={styles.heading}>{markers.length} marker{markers.length === 1 ? '' : 's'}</Text>
      <FlatList
        horizontal
        data={markers}
        keyExtractor={(item) => item.id.toString()}
        showsHorizontalScrollIndicator={false}
        renderItem={({ item }) => (
          <Pressable
            style={styles.card}
            onPress={() => {
              try {
                router.push(`/marker/${item.id}`);
              } catch {
                Alert.alert('Navigation error', 'Could not open the marker details.');
              }
            }}
          >
            <Text numberOfLines={1} style={styles.title}>{item.title}</Text>
            <Text style={styles.count}>{item.imageCount} image(s)</Text>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 24,
  },
  heading: {
    alignSelf: 'flex-start',
    marginBottom: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    backgroundColor: 'rgba(15,23,42,.88)',
    color: '#fff',
    fontWeight: '700',
  },
  card: {
    width: 150,
    marginRight: 8,
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#fff',
  },
  title: { color: '#0f172a', fontWeight: '700' },
  count: { marginTop: 4, color: '#64748b', fontSize: 12 },
});
