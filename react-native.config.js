// Each platform has its own map library. This file, unlike `expo.autolinking` in package.json, is also read by the
// step that lists native components: a listed but missing one closes the iPhone app as soon as it starts.
module.exports = {
  dependencies: {
    '@maplibre/maplibre-react-native': { platforms: { ios: null } },
    'react-native-maps': { platforms: { android: null } },
  },
};
