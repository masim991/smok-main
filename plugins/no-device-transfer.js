// allowBackup=false does not stop phone-to-phone transfer on Android 12+, so the sign-in, records and places are excluded here.
const { withAndroidManifest, withDangerousMod, AndroidConfig } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const all = ['root', 'file', 'database', 'sharedpref', 'external'].map(d => `<exclude domain="${d}" path="." />`).join('');
const rules = `<?xml version="1.0" encoding="utf-8"?>\n<data-extraction-rules><cloud-backup>${all}</cloud-backup><device-transfer>${all}</device-transfer></data-extraction-rules>\n`;

module.exports = config => withDangerousMod(withAndroidManifest(config, c => {
  AndroidConfig.Manifest.getMainApplicationOrThrow(c.modResults).$['android:dataExtractionRules'] = '@xml/data_extraction_rules';
  return c;
}), ['android', c => {
  const dir = path.join(c.modRequest.platformProjectRoot, 'app/src/main/res/xml');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'data_extraction_rules.xml'), rules);
  return c;
}]);
