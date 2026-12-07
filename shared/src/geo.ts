import type { Camera, Destination, TrailPoint } from './types';

/** Denah skematik area stasiun (viewBox 0 0 1000 420). Produk memakai denah / peta lokasi asli. */
export const MAP = {
	width: 1000,
	height: 420,
	shopsY: 30,
	shopsH: 80,
	sidewalkNorthY: 128,
	roadTop: 145,
	roadBottom: 235,
	zoneTop: 240,
	zoneBottom: 278,
	stationTop: 300
};

export const DESTINATIONS: Record<Destination, { x: number; y: number; w: number }> = {
	Toko: { x: 150, y: 70, w: 150 },
	Warung: { x: 390, y: 70, w: 150 },
	Kafe: { x: 630, y: 70, w: 150 },
	Sekolah: { x: 860, y: 70, w: 150 },
	Stasiun: { x: 500, y: 360, w: 260 }
};

export const DESTINATION_LIST: Destination[] = ['Warung', 'Toko', 'Kafe', 'Sekolah', 'Stasiun'];

function nearestCamera(cameras: Camera[], x: number, y: number): Camera {
	let best = cameras[0];
	let bestD = Infinity;
	for (const c of cameras) {
		const d = (c.mapX - x) ** 2 + (c.mapY - y) ** 2;
		if (d < bestD) {
			bestD = d;
			best = c;
		}
	}
	return best;
}

const addMin = (iso: string, min: number) => new Date(new Date(iso).getTime() + min * 60000).toISOString();

/**
 * Bangun jejak pergerakan pengendara antar-kamera: parkir → turun & menyeberang → berjalan → masuk tujuan.
 * Titik "kembali ke kendaraan" ditambahkan saat kasus selesai.
 */
export function buildTrail(cameras: Camera[], parkCam: Camera, dest: Destination, start: string): TrailPoint[] {
	const d = DESTINATIONS[dest];
	const parkX = parkCam.mapX;
	const parkY = MAP.zoneTop + 18;
	const pts: Omit<TrailPoint, 'cameraId'>[] = [];
	pts.push({ at: start, label: 'Parkir di zona larangan', x: parkX, y: parkY });
	if (dest === 'Stasiun') {
		pts.push({ at: addMin(start, 1), label: 'Turun, berjalan ke trotoar selatan', x: parkX, y: MAP.stationTop - 8 });
		pts.push({ at: addMin(start, 2), label: 'Berjalan menuju pintu stasiun', x: (parkX + d.x) / 2, y: MAP.stationTop - 8 });
		pts.push({ at: addMin(start, 3), label: 'Masuk stasiun', x: d.x, y: MAP.stationTop + 12 });
	} else {
		const midX = parkX + Math.sign(d.x - parkX) * Math.min(Math.abs(d.x - parkX), 30);
		pts.push({ at: addMin(start, 1), label: 'Turun, menyeberang jalan', x: midX, y: (MAP.roadTop + MAP.roadBottom) / 2 });
		pts.push({ at: addMin(start, 2), label: 'Berjalan di trotoar utara', x: (midX + d.x) / 2, y: MAP.sidewalkNorthY });
		pts.push({ at: addMin(start, 3), label: `Masuk ${dest.toLowerCase()}`, x: d.x, y: MAP.shopsY + MAP.shopsH - 6 });
	}
	return pts.map((p) => ({ ...p, cameraId: nearestCamera(cameras.filter((c) => c.status === 'online'), p.x, p.y).id }));
}

export function returnPoint(trail: TrailPoint[], at: string): TrailPoint {
	const first = trail[0];
	return { at, cameraId: first.cameraId, label: 'Kembali ke kendaraan', x: first.x + 14, y: first.y };
}
