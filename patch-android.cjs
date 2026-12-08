const fs = require('fs');
const mp = 'android/app/src/main/AndroidManifest.xml';
let m = fs.readFileSync(mp, 'utf8');
if (!m.includes('zb-patched')) {
  const perms = ['INTERNET','ACCESS_NETWORK_STATE','ACCESS_WIFI_STATE','CAMERA','RECORD_AUDIO','MODIFY_AUDIO_SETTINGS','ACCESS_FINE_LOCATION','ACCESS_COARSE_LOCATION','POST_NOTIFICATIONS','VIBRATE'];
  let add = '    <!-- zb-patched -->\n';
  for (const p of perms) {
    if (!m.includes('android.permission.' + p + '"')) add += '    <uses-permission android:name="android.permission.' + p + '" />\n';
  }
  add += '    <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="28" />\n';
  add += '    <uses-feature android:name="android.hardware.camera" android:required="false" />\n';
  add += '    <uses-feature android:name="android.hardware.microphone" android:required="false" />\n';
  add += '    <uses-feature android:name="android.hardware.location.gps" android:required="false" />\n';
  if (!/usesCleartextTraffic/.test(m)) m = m.replace('<application', '<application android:usesCleartextTraffic="true"');
  if (!/windowSoftInputMode/.test(m)) m = m.replace('<activity', '<activity android:windowSoftInputMode="adjustResize"');
  m = m.replace('<application', add + '    <application');
  fs.writeFileSync(mp, m);
  console.log('manifest patched');
}
const gp = 'android/app/build.gradle';
let g = fs.readFileSync(gp, 'utf8');
if (!g.includes('androidx.webkit')) {
  g = g.replace(/dependencies\s*\{/, 'dependencies {\n    implementation "androidx.webkit:webkit:1.12.1"');
  fs.writeFileSync(gp, g);
  console.log('gradle patched');
}
