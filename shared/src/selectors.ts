import type { AppState, Destination, Tariff, ViolationCase } from './types';
import { DESTINATION_LIST } from './geo';

const DAY = 86400000;
const t = (iso: string) => new Date(iso).getTime();

/** Durasi kendaraan di zona larangan (menit) */
export function caseDurationMin(c: ViolationCase, nowIso: string): number {
	const end = c.closedAt && c.status !== 'eskalasi' ? t(c.closedAt) : t(nowIso);
	return Math.max(0, Math.round((end - t(c.detectedAt)) / 60000));
}

/** Pelanggaran terverifikasi = dikirim ke petugas (otomatis atau divalidasi operator) */
export const isVerified = (c: ViolationCase) => c.status === 'dikirim' || c.status === 'eskalasi' || c.status === 'ditutup';
export const isOpen = (c: ViolationCase) => c.status === 'validasi' || c.status === 'dikirim' || c.status === 'eskalasi';

export function startOfDay(iso: string) {
	const d = new Date(iso);
	d.setHours(0, 0, 0, 0);
	return d.getTime();
}

export function casesBetween(state: AppState, fromMs: number, toMs: number) {
	return state.cases.filter((c) => {
		const x = t(c.detectedAt);
		return x >= fromMs && x < toMs;
	});
}

export const todayCases = (state: AppState) => casesBetween(state, startOfDay(state.now), startOfDay(state.now) + DAY);

/** Riwayat kasus suatu plat (terbaru dulu), dibatasi retensi */
export function plateCases(state: AppState, plate: string) {
	const norm = normPlate(plate);
	const minT = t(state.now) - state.retentionDays * DAY;
	return state.cases
		.filter((c) => c.plate && normPlate(c.plate) === norm && t(c.detectedAt) >= minT)
		.sort((a, b) => b.detectedAt.localeCompare(a.detectedAt));
}
export const normPlate = (p: string) => p.toUpperCase().replace(/\s+/g, '');

/** Jumlah pelanggaran terverifikasi + kasus terbuka dalam N hari terakhir */
export function repeatCount(state: AppState, plate: string | null, days = 30): number {
	if (!plate) return 0;
	const minT = t(state.now) - days * DAY;
	return plateCases(state, plate).filter((c) => t(c.detectedAt) >= minT && (isVerified(c) || c.status === 'validasi')).length;
}

export function repeatOffenders(state: AppState, fromMs: number, toMs: number, min = 2) {
	const counts = new Map<string, number>();
	for (const c of casesBetween(state, fromMs, toMs)) if (c.plate && isVerified(c)) counts.set(c.plate, (counts.get(c.plate) ?? 0) + 1);
	return [...counts.entries()].filter(([, n]) => n >= min).sort((a, b) => b[1] - a[1]);
}

/** Status ringkas per kamera untuk video wall */
export function cameraSummary(state: AppState) {
	return state.cameras.map((cam) => {
		const open = state.cases.filter((c) => c.cameraId === cam.id && isOpen(c));
		return {
			camera: cam,
			zone: state.zones.find((z) => z.cameraId === cam.id) ?? null,
			violations: open.filter((c) => c.status === 'dikirim' || c.status === 'eskalasi'),
			validations: open.filter((c) => c.status === 'validasi'),
			tracked: state.tracked.filter((v) => v.cameraId === cam.id)
		};
	});
}

// ---------- PAD ----------
export function caseRevenue(c: ViolationCase, tariff: Tariff, nowIso: string): number {
	const item = tariff[c.vehicleType];
	if (item.unit === 'per masuk') return item.rate;
	return item.rate * Math.max(1, Math.ceil(caseDurationMin(c, nowIso) / 60));
}

export function padEstimate(state: AppState, fromMs: number, toMs: number) {
	const verified = casesBetween(state, fromMs, toMs).filter(isVerified);
	const perCamera = new Map<string, number>();
	const perType = { motor: { n: 0, rp: 0 }, mobil: { n: 0, rp: 0 } };
	let total = 0;
	for (const c of verified) {
		const rp = caseRevenue(c, state.tariff, state.now);
		total += rp;
		perCamera.set(c.cameraId, (perCamera.get(c.cameraId) ?? 0) + rp);
		perType[c.vehicleType].n++;
		perType[c.vehicleType].rp += rp;
	}
	return {
		total,
		count: verified.length,
		perType,
		perCamera: [...perCamera.entries()].sort((a, b) => b[1] - a[1])
	};
}

// ---------- agregat dashboard ----------
export function hourlyCounts(cases: ViolationCase[], from = 6, to = 21) {
	const out: { hour: number; n: number }[] = [];
	for (let h = from; h <= to; h++) out.push({ hour: h, n: 0 });
	for (const c of cases) {
		const h = new Date(c.detectedAt).getHours();
		const row = out.find((r) => r.hour === h);
		if (row) row.n++;
	}
	return out;
}

/** Tren mingguan: M-7 … M-0 (minggu berjalan) */
export function weeklyTrend(state: AppState, weeks = 8) {
	const end = startOfDay(state.now) + DAY;
	const out: { label: string; verified: number; repeat: number; from: number }[] = [];
	for (let w = weeks - 1; w >= 0; w--) {
		const to = end - w * 7 * DAY;
		const from = to - 7 * DAY;
		const cases = casesBetween(state, from, to).filter(isVerified);
		const plates = new Map<string, number>();
		for (const c of cases) if (c.plate) plates.set(c.plate, (plates.get(c.plate) ?? 0) + 1);
		const repeat = cases.filter((c) => c.plate && (plates.get(c.plate) ?? 0) >= 2).length;
		out.push({ label: `M-${w}`, verified: cases.length, repeat, from });
	}
	return out;
}

/** Heatmap kamera × blok jam (3 jam) */
export const HOUR_BLOCKS = [6, 9, 12, 15, 18, 21];
export function heatmap(state: AppState, fromMs: number, toMs: number) {
	const cases = casesBetween(state, fromMs, toMs).filter(isVerified);
	const cams = state.cameras.map((c) => c.id);
	const grid = cams.map((id) => ({
		cameraId: id,
		cells: HOUR_BLOCKS.map((h) => cases.filter((c) => c.cameraId === id && blockOf(c.detectedAt) === h).length)
	}));
	return grid.filter((g) => g.cells.some((n) => n > 0)).sort((a, b) => sum(b.cells) - sum(a.cells));
}
const sum = (a: number[]) => a.reduce((s, x) => s + x, 0);
function blockOf(iso: string) {
	const h = new Date(iso).getHours();
	let b = HOUR_BLOCKS[0];
	for (const x of HOUR_BLOCKS) if (h >= x) b = x;
	return b;
}

export function destinationCounts(cases: ViolationCase[]) {
	const m = new Map<Destination, number>(DESTINATION_LIST.map((d) => [d, 0]));
	for (const c of cases) if (c.destination) m.set(c.destination, (m.get(c.destination) ?? 0) + 1);
	return [...m.entries()].map(([dest, n]) => ({ dest, n })).sort((a, b) => b.n - a.n);
}

/** Rekomendasi berbasis data (aturan sederhana untuk prototype) */
export function recommendations(state: AppState, fromMs: number, toMs: number) {
	const cases = casesBetween(state, fromMs, toMs).filter(isVerified);
	if (!cases.length) return [];
	const recs: { title: string; body: string; target: string }[] = [];
	const hours = hourlyCounts(cases).sort((a, b) => b.n - a.n);
	const top2 = hours.slice(0, 2).map((h) => h.hour).sort((a, b) => a - b);
	const byCam = new Map<string, number>();
	for (const c of cases) byCam.set(c.cameraId, (byCam.get(c.cameraId) ?? 0) + 1);
	const camRank = [...byCam.entries()].sort((a, b) => b[1] - a[1]);
	const [topCam, topN] = camRank[0];
	const share = Math.round((topN / cases.length) * 100);
	const cam = state.cameras.find((c) => c.id === topCam)!;
	recs.push({
		title: 'Penempatan petugas di jam padat',
		body: `${share}% pelanggaran terjadi di ${topCam} (${cam.label}). Jam terpadat ${top2.map((h) => `${pad2(h)}:00`).join(' & ')}. Tempatkan petugas tetap di titik ini pada jam tersebut.`,
		target: 'Pimpinan Security'
	});
	const dest = destinationCounts(cases)[0];
	recs.push({
		title: 'Penataan kantong parkir resmi',
		body: `${Math.round((dest.n / cases.length) * 100)}% pengendara menuju ${dest.dest.toLowerCase()} setelah parkir liar. Kantong parkir resmi dekat ${dest.dest.toLowerCase()} berpotensi menyerap permintaan dan mengembalikan retribusi ke PAD.`,
		target: 'Dishub'
	});
	const rep = repeatOffenders(state, fromMs, toMs);
	if (rep.length) {
		recs.push({
			title: 'Sanksi bertahap untuk pelanggar berulang',
			body: `${rep.length} plat melanggar ≥ 2 kali pada periode ini (tertinggi ${rep[0][0]}: ${rep[0][1]}×). Terapkan teguran → sanksi bertahap berbasis riwayat plat.`,
			target: 'Dishub & Stasiun'
		});
	}
	return recs;
}
const pad2 = (n: number) => String(n).padStart(2, '0');
