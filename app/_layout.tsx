import { Stack } from 'expo-router';
// configures the stack navigation between full screen map and marker details screen
import { DatabaseProvider } from '../contexts/DatabaseContext'; 
// wraps every screen with DatabaseProvider
import '../services/notifications';
import '../services/tasks';

export default function RootLayout() {
  return (
    <DatabaseProvider>
      <Stack screenOptions={{ headerStyle: { backgroundColor: '#0f172a' }, headerTintColor: '#fff' }}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="marker/[id]" options={{ title: 'Marker Details' }} />
      </Stack>
    </DatabaseProvider>
  );
}
