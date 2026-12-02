import { Stack } from 'expo-router';

export default function RootLayout() {
  return (
    <Stack screenOptions={{ headerStyle: { backgroundColor: '#0f172a' }, headerTintColor: '#fff' }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="marker/[id]" options={{ title: 'Marker Details' }} />
    </Stack>
  );
}
