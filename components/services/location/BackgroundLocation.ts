import * as Location from 'expo-location';

// Older versions had a "background tracking" switch that only wrote coordinates to the console.
// The OS may still be running it on devices that turned it on, so it is stopped at launch.
export async function stopBackgroundLocation(): Promise<void> {
  try {
    if (await Location.hasStartedLocationUpdatesAsync('bg-location-task')) await Location.stopLocationUpdatesAsync('bg-location-task');
  } catch (e) {
    console.warn('[BG Location] stop failed', e);
  }
}
