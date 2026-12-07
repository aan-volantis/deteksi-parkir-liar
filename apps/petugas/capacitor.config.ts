import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
	appId: 'io.volantis.parkirliar.petugas',
	appName: 'Petugas Parkir',
	webDir: 'build',
	server: {
		// Prototype: aplikasi memanggil mock API via HTTP di jaringan lokal.
		// Produksi: HTTPS + sertifikat Pemkot, hapus dua baris ini.
		androidScheme: 'http',
		cleartext: true
	},
	plugins: {
		LocalNotifications: { iconColor: '#E8A33D' }
	},
	android: { backgroundColor: '#13213C' }
};

export default config;
