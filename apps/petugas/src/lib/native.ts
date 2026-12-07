// Integrasi native Android via Capacitor, dengan fallback web agar bisa diuji di browser.
import { Capacitor } from '@capacitor/core';

export const isNative = () => Capacitor.isNativePlatform();

let notifReady: Promise<boolean> | null = null;
async function ensureNotif(): Promise<boolean> {
	if (!isNative()) return false;
	notifReady ??= (async () => {
		const { LocalNotifications } = await import('@capacitor/local-notifications');
		const p = await LocalNotifications.checkPermissions();
		if (p.display === 'granted') return true;
		return (await LocalNotifications.requestPermissions()).display === 'granted';
	})().catch(() => false);
	return notifReady;
}

/** Getar + notifikasi sistem saat ada pelanggaran terverifikasi baru. Produksi: FCM push. */
export async function notifyNewCase(id: string, title: string, body: string) {
	try {
		if (isNative()) {
			const { Haptics, NotificationType } = await import('@capacitor/haptics');
			await Haptics.notification({ type: NotificationType.Warning });
			if (await ensureNotif()) {
				const { LocalNotifications } = await import('@capacitor/local-notifications');
				await LocalNotifications.schedule({ notifications: [{ id: Number(id) || Date.now() % 1e6, title, body, extra: { caseId: id } }] });
			}
		} else if ('vibrate' in navigator) {
			navigator.vibrate?.([120, 60, 120]);
		}
	} catch {
		/* notifikasi bersifat best-effort */
	}
}

export async function requestNotifPermission() {
	return ensureNotif();
}

/** Ambil foto bukti lapangan. Android: kamera native. Browser: input file. Hasil: data URL JPEG ≤ 1024px. */
export async function takePhoto(): Promise<string | null> {
	if (isNative()) {
		const { Camera, CameraResultType, CameraSource } = await import('@capacitor/camera');
		const p = await Camera.getPhoto({ quality: 60, width: 1024, resultType: CameraResultType.DataUrl, source: CameraSource.Prompt, promptLabelHeader: 'Foto bukti', promptLabelPhoto: 'Dari galeri', promptLabelPicture: 'Ambil foto' });
		return p.dataUrl ?? null;
	}
	return new Promise((resolve) => {
		const input = document.createElement('input');
		input.type = 'file';
		input.accept = 'image/*';
		input.capture = 'environment';
		input.onchange = async () => {
			const f = input.files?.[0];
			resolve(f ? await downscale(f) : null);
		};
		input.click();
	});
}

async function downscale(file: File, max = 1024): Promise<string> {
	const url = URL.createObjectURL(file);
	try {
		const img = await new Promise<HTMLImageElement>((res, rej) => {
			const i = new Image();
			i.onload = () => res(i);
			i.onerror = rej;
			i.src = url;
		});
		const k = Math.min(1, max / Math.max(img.width, img.height));
		const c = document.createElement('canvas');
		c.width = Math.round(img.width * k);
		c.height = Math.round(img.height * k);
		c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
		return c.toDataURL('image/jpeg', 0.7);
	} finally {
		URL.revokeObjectURL(url);
	}
}

/** Tombol kembali Android: mundur di riwayat, keluar di layar utama. */
export async function setupBackButton(isRoot: () => boolean) {
	if (!isNative()) return;
	const { App } = await import('@capacitor/app');
	App.addListener('backButton', ({ canGoBack }) => {
		if (!isRoot() && canGoBack) history.back();
		else App.exitApp();
	});
	const { LocalNotifications } = await import('@capacitor/local-notifications');
	LocalNotifications.addListener('localNotificationActionPerformed', (e) => {
		const id = e.notification.extra?.caseId;
		window.dispatchEvent(new CustomEvent('open-case', { detail: id }));
	});
}
