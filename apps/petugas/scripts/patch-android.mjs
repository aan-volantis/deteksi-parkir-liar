// Dijalankan setelah `cap add android`: izinkan HTTP ke mock API (prototype) dan izin kamera/notifikasi.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const path = 'android/app/src/main/AndroidManifest.xml';
if (!existsSync(path)) {
	console.error('AndroidManifest.xml tidak ditemukan. Jalankan `npx cap add android` dulu.');
	process.exit(1);
}
let xml = readFileSync(path, 'utf8');
if (!xml.includes('usesCleartextTraffic')) {
	xml = xml.replace('<application', '<application\n        android:usesCleartextTraffic="true"');
}
const perms = ['android.permission.CAMERA', 'android.permission.POST_NOTIFICATIONS', 'android.permission.VIBRATE', 'android.permission.READ_MEDIA_IMAGES'];
for (const p of perms) {
	if (!xml.includes(p)) xml = xml.replace('</manifest>', `    <uses-permission android:name="${p}" />\n</manifest>`);
}
writeFileSync(path, xml);
console.log('AndroidManifest.xml diperbarui: cleartext HTTP + izin kamera, notifikasi, getar.');
