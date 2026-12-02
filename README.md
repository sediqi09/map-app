# Map App

A React Native and Expo application for placing map markers and attaching photos to locations.

## Features

- Full-screen map with long-press marker creation
- Interactive markers and a marker detail sheet
- Photo selection from the device library
- Add and remove marker images
- Marker deletion
- Marker and image persistence with AsyncStorage
- Loading, permission, navigation, picker, and map error handling

## Installation

Requirements: Node.js LTS and Expo Go on a physical device.

```bash
npm install
npx expo start
```

Scan the QR code with Expo Go. For Android or iOS development builds, run `npm run android` or `npm run ios`.

## Implementation

Expo Router provides file-based navigation through `app/index.tsx` and `app/marker/[id].tsx`. Marker and image types are declared in `types.ts`. A small shared store backed by AsyncStorage keeps marker state synchronized across screens and reloads. React Native Maps renders the map and handles long presses.

Expo Image Picker requests photo-library permission and attaches the selected image URI to the marker. UI components are separated under `components/`.

## Known limitations

- Image persistence depends on the lifetime of device-provided image URIs.
- Map providers and offline availability depend on the Expo platform/build.
- No remote database or account synchronization is included.
