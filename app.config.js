// Adds the Google Maps key for Android builds to app.json. Set GOOGLE_MAPS_ANDROID_KEY in .env or the EAS environment.
module.exports = ({ config }) => {
  const apiKey = process.env.GOOGLE_MAPS_ANDROID_KEY;
  if (!apiKey) console.warn('GOOGLE_MAPS_ANDROID_KEY is not set: the Android app will show a notice instead of the map.');
  return {
    ...config,
    android: { ...config.android, ...(apiKey && { config: { googleMaps: { apiKey } } }) },
    extra: { ...config.extra, hasGoogleMapsKey: !!apiKey },
  };
};
