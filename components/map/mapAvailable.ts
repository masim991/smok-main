import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';

// Google Maps on Android needs a key in the build; iOS uses Apple Maps and Expo Go brings its own key.
export const mapAvailable =
  Platform.OS !== 'android' ||
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
  Constants.expoConfig?.extra?.hasGoogleMapsKey === true;
