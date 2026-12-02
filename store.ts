import AsyncStorage from '@react-native-async-storage/async-storage';
import { MarkerData } from './types';

const STORAGE_KEY = 'map-app-markers';

let markers: MarkerData[] = [];
let listeners = new Set<(markers: MarkerData[]) => void>();

export function subscribeMarkers(listener: (markers: MarkerData[]) => void) {
  listeners.add(listener);
  listener(markers);
  return () => {
    listeners.delete(listener);
  };
}

function publish(next: MarkerData[]) {
  markers = next;
  listeners.forEach((listener) => listener(markers));
  void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(markers)).catch((error) => {
    console.warn('Could not save markers', error);
  });
}

export async function loadMarkers() {
  try {
    const saved = await AsyncStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as MarkerData[];
      if (Array.isArray(parsed)) {
        markers = parsed;
      }
    }
  } catch (error) {
    console.warn('Could not load markers', error);
  }
  listeners.forEach((listener) => listener(markers));
  return markers;
}

export function getMarkers() {
  return markers;
}

export function getMarker(id: string) {
  return markers.find((marker) => marker.id === id);
}

export function addMarker(marker: MarkerData) {
  publish([...markers, marker]);
}

export function updateMarker(id: string, changes: Partial<MarkerData>) {
  publish(markers.map((marker) => (marker.id === id ? { ...marker, ...changes } : marker)));
}

export function removeMarker(id: string) {
  publish(markers.filter((marker) => marker.id !== id));
}
