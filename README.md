# Map App

A React Native and Expo application for placing map markers and attaching photos to locations. Marker and image records are stored in a local SQLite database.

## Features

- Full-screen map with long-press marker creation
- Interactive markers and a marker detail sheet
- Photo selection from the device library
- Add and remove marker images
- Marker deletion
- Marker and image persistence with SQLite
- A React Context provider for database access, loading state, and errors
- Cascading image cleanup when deleting a marker
- Current device location on the map with foreground GPS updates
- Local notifications when entering the 100 m area around a saved marker
- Duplicate-notification prevention and notification dismissal after leaving a 150 m reset radius
- Optional background geofence notifications
- Loading, permission, navigation, picker, database, and map error handling

## Installation

Requirements: Node.js LTS and Expo Go on a physical device.

```bash
npm install
npx expo start
```

Scan the QR code with Expo Go. For Android or iOS development builds, run `npm run android` or `npm run ios`.
Foreground location and local notifications can be tested in Expo Go. Background geofencing requires a development build because iOS background location is not supported in Expo Go. On a Windows computer, build an iOS development app with EAS and install it on the iPhone.

## Implementation

Expo Router provides file-based navigation through `app/index.tsx` and `app/marker/[id].tsx`. Marker and image types are declared in `types.ts`. The database schema and CRUD operations are separated under `database/`, while `contexts/DatabaseContext.tsx` manages the SQLite connection and exposes operations to the screens.

The versioned `markers.db` database uses `markers` and `marker_images` tables with a foreign key configured to delete associated images when a marker is deleted. If data exists from Assignment 1, the app imports it into SQLite once during initialization.

Expo Image Picker requests photo-library permission and stores the selected image URI with its marker. It does not copy the image file into the app's own directory, so an image may become unavailable if its URI is no longer valid. React Native Maps renders the map and handles long presses. UI components are separated under `components/`.

The map requests foreground location permission, centers on and displays the device location, and checks for nearby markers while the app is active. Foreground notifications trigger within 100 meters and are cleared after moving beyond 150 meters to reduce GPS-boundary flicker. Native background geofences use a 100-meter entry/exit radius. The notification manager keeps active notification IDs in memory and removes state for deleted markers.

Users can optionally enable background alerts. The app registers native geofences for saved markers (up to 20 on iOS and 100 on Android). Background geofencing requires foreground and background location permission, notification permission, and a development build. Mobile operating systems may delay or limit background updates, and force-quitting the app can stop background monitoring.

## Testing Task 3

1. Run `npx expo start` and open the app on a real device or location-enabled simulator.
2. Grant foreground location and notification permissions. Confirm the blue location dot and coordinates appear.
3. Long-press the map near the blue dot to create a nearby marker. A local notification should appear.
4. Move the simulated/device location away from the marker. The notification should be dismissed outside the proximity range; entering again should notify again.
5. To test background alerts, install a development build, enable **Enable background alerts**, allow background location, then put the app in the background and move the simulated location into/out of a marker region.

## Known limitations

- Image-file availability depends on the lifetime of device-provided image URIs.
- Map providers and offline availability depend on the Expo platform/build.
- No remote database or account synchronization is included.
- SQLite is configured for the mobile app; running it on web requires the Expo SQLite web setup (WASM and cross-origin headers).
- Background geofencing is not available in Expo Go on iOS; use a development build to test that optional mode.
