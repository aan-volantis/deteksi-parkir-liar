// Mesin aturan (Ontology + aturan) dan simulator deteksi untuk prototype.
// Dipakai bersama oleh mock API server dan mode lokal di aplikasi web / petugas.
import { buildTrail, DESTINATION_LIST, returnPoint } from './geo';
import type {
	Action,
	AppState,
	AuditEvent,
	Camera,
	ConfidenceLevel,
	Destination,
	Officer,
	Outcome,
	TrackedVehicle,
	VehicleType,
	ViolationCase,
	Zone
} from './types';

// ---------- utilitas ----------
export function mulberry32(seed: number) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}
type Rng = () => number;
const pick = <T>(r: Rng, arr: readonly T[]): T => arr[Math.floor(r() * arr.length)];
function weighted<T>(r: Rng, items: readonly [T, number][]): T {
	const total = items.reduce((s, [, w]) => s + w, 0);
	let x = r() * total;
	for (const [v, w] of items) {
		x -= w;
		if (x <= 0) return v;
	}
	return items[items.length - 1][0];
}
const iso = (d: Date | number) => new Date(d).toISOString();
const addMin = (s: string, m: number) => iso(new Date(s).getTime() + m * 60000);
const pad = (n: number, l = 4) => String(n).padStart(l, '0');
const LETTERS = 'ABCDEFGHJKLMNPRSTUVWXYZ';
export const randomPlate = (r: Rng) =>
	`AB ${1000 + Math.floor(r() * 8999)} ${LETTERS[Math.floor(r() * LETTERS.length)]}${LETTERS[Math.floor(r() * LETTERS.length)]}`;
const COLORS = ['Hitam', 'Putih', 'Silver', 'Merah', 'Abu-abu', 'Biru'];

export const OUTCOME_LABEL: Record<Outcome, string> = {
	dipindahkan: 'Kendaraan dipindahkan',
	teguran: 'Teguran diberikan',
	sanksi: 'Sanksi diberikan'
};

// ---------- master data ----------
export function seedCameras(registeredAt = '2026-11-20T02:00:00.000Z'): Camera[] {
	const base: Pick<Camera, 'id' | 'label' | 'location' | 'status' | 'mapX' | 'mapY'>[] = [
		{ id: 'K01', label: 'Zona A', location: 'Depan pintu utama, sisi selatan', status: 'online', mapX: 110, mapY: 290 },
		{ id: 'K02', label: 'Zona A', location: 'Depan pintu utama, sisi utara', status: 'online', mapX: 260, mapY: 138 },
		{ id: 'K03', label: 'Zona B', location: 'Drop-off barat, sisi selatan', status: 'online', mapX: 320, mapY: 290 },
		{ id: 'K04', label: 'Zona B', location: 'Drop-off barat, sisi utara', status: 'online', mapX: 500, mapY: 138 },
		{ id: 'K05', label: 'Zona C', location: 'Halte ojek, sisi selatan', status: 'online', mapX: 520, mapY: 290 },
		{ id: 'K06', label: 'Zona C', location: 'Halte ojek, sisi utara', status: 'online', mapX: 740, mapY: 138 },
		{ id: 'K07', label: 'Zona D', location: 'Drop-off timur, sisi selatan', status: 'online', mapX: 720, mapY: 290 },
		{ id: 'K08', label: 'Zona D', location: 'Drop-off timur, sisi utara', status: 'online', mapX: 930, mapY: 138 },
		{ id: 'K09', label: 'Pintu utara', location: 'Akses pejalan kaki utara', status: 'online', mapX: 30, mapY: 138 },
		{ id: 'K10', label: 'Pintu selatan', location: 'Pintu selatan stasiun', status: 'offline', mapX: 500, mapY: 405 },
		{ id: 'K11', label: 'Jalan barat', location: 'Ruas jalan barat', status: 'online', mapX: 20, mapY: 190 },
		{ id: 'K12', label: 'Jalan timur', location: 'Ruas jalan timur', status: 'online', mapX: 980, mapY: 190 }
	];
	// Merek contoh: CCTV kota yang sudah terpasang, beragam vendor (bebas brand)
	const brands = ['Hikvision', 'Dahua', 'Axis', 'Hanwha', 'Uniview'];
	return base.map((c, i) => ({
		...c,
		streamUrl: `rtsp://10.20.${Math.floor(i / 4) + 1}.${11 + i}:554/stream1`,
		brand: brands[i % brands.length],
		resolution: i % 3 === 2 ? '1280x720' : '1920x1080',
		fps: i % 3 === 2 ? 15 : 25,
		registeredBy: 'Admin AD-01',
		registeredAt
	}));
}

/** ID kamera berikutnya: K13, K14, … */
export function nextCameraId(cameras: Pick<Camera, 'id'>[]): string {
	const max = Math.max(0, ...cameras.map((c) => Number(c.id.replace(/\D/g, '')) || 0));
	return `K${String(max + 1).padStart(2, '0')}`;
}

/** Sembunyikan kredensial di URL stream sebelum ditampilkan / dicatat di log */
export function maskStreamUrl(url: string): string {
	return url.replace(/\/\/([^@/]+)@/, '//•••@');
}

const ZONE_SHAPES: [number, number][][] = [
	[[0.07, 0.55], [0.6, 0.5], [0.66, 0.74], [0.05, 0.8]],
	[[0.3, 0.52], [0.92, 0.5], [0.95, 0.76], [0.26, 0.8]],
	[[0.12, 0.5], [0.78, 0.53], [0.8, 0.76], [0.08, 0.74]]
];

export function seedZones(cameras: Camera[]): Zone[] {
	const pending = new Set(['K05', 'K12']); // belum dikonfigurasi (contoh)
	return cameras.map((c, i) => ({
		id: `Z-${c.id}`,
		cameraId: c.id,
		name: c.label.startsWith('Zona') ? c.label : `Zona ${c.label.toLowerCase()}`,
		polygon: ZONE_SHAPES[i % ZONE_SHAPES.length].map((p) => [...p] as [number, number]),
		thresholdMin: c.id === 'K09' || c.id === 'K11' ? 3 : 5,
		activeFrom: '06:00',
		activeTo: '22:00',
		exemptPlates: ['AB 1 A', 'AB 1001 DH'],
		active: !pending.has(c.id)
	}));
}

export function seedOfficers(): Officer[] {
	return [
		{ id: 'PTG-A', code: 'Petugas A', name: 'Budi Santoso', area: 'Zona A & B', cameraIds: ['K01', 'K02', 'K03', 'K04', 'K09', 'K11'], onDuty: true },
		{ id: 'PTG-B', code: 'Petugas B', name: 'Sri Lestari', area: 'Zona B & C', cameraIds: ['K03', 'K04', 'K05', 'K06', 'K10'], onDuty: true },
		{ id: 'PTG-C', code: 'Petugas C', name: 'Agus Prasetyo', area: 'Zona C & D', cameraIds: ['K06', 'K07', 'K08', 'K12'], onDuty: true }
	];
}

// ---------- pembuat kasus ----------
export function levelFor(conf: number, t: { high: number; medium: number }): ConfidenceLevel {
	return conf >= t.high ? 'tinggi' : conf >= t.medium ? 'menengah' : 'rendah';
}

function bboxInZone(zone: Zone | undefined, r: Rng): [number, number, number, number] {
	const poly = zone?.polygon ?? ZONE_SHAPES[0];
	const xs = poly.map((p) => p[0]);
	const ys = poly.map((p) => p[1]);
	const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
	const w = 0.16, h = 0.15;
	const x = minX + 0.04 + r() * Math.max(0.01, maxX - minX - w - 0.08);
	const y = minY + (maxY - minY - h) / 2 + (r() - 0.5) * 0.04;
	return [round(x), round(y), w, h];
}
const round = (n: number) => Math.round(n * 1000) / 1000;

export function officerFor(state: Pick<AppState, 'officers' | 'cases'>, cameraId: string): Officer | null {
	const candidates = state.officers.filter((o) => o.onDuty && o.cameraIds.includes(cameraId));
	const pool = candidates.length ? candidates : state.officers.filter((o) => o.onDuty);
	if (!pool.length) return null;
	// pilih petugas dengan beban kasus terbuka paling sedikit
	const load = (o: Officer) => state.cases.filter((c) => c.officerId === o.id && c.status === 'dikirim').length;
	return [...pool].sort((a, b) => load(a) - load(b))[0];
}

const ev = (at: string, actor: string, actorType: AuditEvent['actorType'], text: string): AuditEvent => ({ at, actor, actorType, text });

interface NewCaseInput {
	seq: number;
	camera: Camera;
	zone: Zone;
	plate: string | null;
	vehicleType: VehicleType;
	vehicleColor: string;
	detectedAt: string;
	confidence: number;
	destination: Destination;
	r: Rng;
	withTrail: boolean;
}

function newCase(state: Pick<AppState, 'thresholds' | 'cameras'>, x: NewCaseInput): ViolationCase {
	const level = levelFor(x.confidence, state.thresholds);
	const crossAt = addMin(x.detectedAt, x.zone.thresholdMin);
	return {
		id: pad(x.seq),
		cameraId: x.camera.id,
		zoneId: x.zone.id,
		plate: x.plate,
		vehicleType: x.vehicleType,
		vehicleColor: x.vehicleColor,
		detectedAt: x.detectedAt,
		thresholdMin: x.zone.thresholdMin,
		confidence: round(x.confidence),
		level,
		status: level === 'tinggi' ? 'dikirim' : level === 'menengah' ? 'validasi' : 'dicatat',
		officerId: null,
		acknowledgedAt: null,
		sentAt: null,
		closedAt: null,
		outcome: null,
		note: null,
		photos: [],
		rejectReason: null,
		escalation: null,
		destination: x.destination,
		trail: x.withTrail ? buildTrail(state.cameras, x.camera, x.destination, x.detectedAt) : [],
		bbox: bboxInZone(x.zone, x.r),
		events: [
			ev(x.detectedAt, 'Sistem', 'sistem', `Kendaraan terdeteksi di ${x.zone.name} (${x.camera.id})`),
			ev(
				crossAt,
				'Sistem',
				'sistem',
				`Lewat ambang ${x.zone.thresholdMin} mnt · plat ${x.plate ?? 'tidak terbaca'} · confidence ${level} (${Math.round(x.confidence * 100)}%)`
			)
		]
	};
}

function dispatchToOfficer(state: AppState, c: ViolationCase, at: string) {
	const o = officerFor(state, c.cameraId);
	c.status = 'dikirim';
	c.sentAt = at;
	c.officerId = o?.id ?? null;
	c.events.push(
		ev(at, 'Sistem', 'sistem', o ? `Notifikasi ke ${o.code}, dengan bukti dan arah pengendara` : 'Tidak ada petugas bertugas — menunggu penugasan')
	);
}

// ---------- seed ----------
const REPEAT_POOL = ['AB 7781 KD', 'AB 2210 GH', 'AB 4521 JK', 'AB 6630 LM', 'AB 1987 PQ', 'AB 8842 RS', 'AB 3170 TV', 'AB 5502 MN', 'AB 9134 HD', 'AB 2468 UW', 'AB 1357 XZ', 'AB 8080 JL'];

export function createInitialState(nowDate: Date = new Date(), seed = 20261207): AppState {
	const r = mulberry32(seed);
	const now = iso(nowDate);
	const cameras = seedCameras(addMin(now, -60 * 24 * 17));
	const zones = seedZones(cameras);
	const officers = seedOfficers();
	const cam = (id: string) => cameras.find((c) => c.id === id)!;
	const zoneOf = (id: string) => zones.find((z) => z.cameraId === id)!;
	const state: AppState = {
		version: 1,
		now,
		site: 'Stasiun Yogyakarta (Tugu) · Pilot',
		cameras,
		zones,
		officers,
		cases: [],
		tracked: [],
		tariff: {
			motor: { rate: 2000, unit: 'per masuk' },
			mobil: { rate: 5000, unit: 'per jam' },
			effectiveSince: '2026-01-01',
			updatedBy: 'Dishub (contoh)'
		},
		thresholds: { high: 0.85, medium: 0.6 },
		retentionDays: 90,
		nextSeq: 1,
		sim: { running: true, speed: 30, autoOfficer: false },
		configLog: [ev(addMin(now, -60 * 24 * 3), 'Supervisor CC-01', 'supervisor', 'Ambang confidence ditetapkan: tinggi ≥ 85%, menengah ≥ 60%')]
	};

	// --- riwayat 60 hari (kasus kompak, tanpa jejak) ---
	const hist: Array<Omit<NewCaseInput, 'seq'> & { status: 'ditutup' | 'ditolak' | 'dicatat'; outcome: Outcome; durMin: number; escalated: boolean }> = [];
	const camWeights: [string, number][] = [['K01', 9], ['K02', 4], ['K03', 7], ['K04', 3], ['K06', 3], ['K07', 5], ['K08', 2], ['K09', 2], ['K11', 2]];
	const hourWeights: [number, number][] = [[6, 4], [7, 9], [8, 8], [9, 4], [10, 3], [11, 3], [12, 4], [13, 3], [14, 3], [15, 4], [16, 7], [17, 9], [18, 8], [19, 4], [20, 2], [21, 1]];
	const destWeights: [Destination, number][] = [['Warung', 35], ['Toko', 28], ['Kafe', 20], ['Sekolah', 12], ['Stasiun', 5]];
	const today0 = new Date(nowDate);
	today0.setHours(0, 0, 0, 0);
	for (let d = 60; d >= 1; d--) {
		const day = new Date(today0.getTime() - d * 86400000);
		const dow = day.getDay();
		// tren menurun pelan (efek penindakan) + akhir pekan lebih ramai
		const base = 5 + (d / 60) * 3 + (dow === 5 || dow === 6 ? 2 : 0);
		const n = Math.round(base + (r() - 0.5) * 4);
		for (let i = 0; i < n; i++) {
			const camId = weighted(r, camWeights);
			const hour = weighted(r, hourWeights);
			const t = new Date(day);
			t.setHours(hour, Math.floor(r() * 60), Math.floor(r() * 60));
			const rp = r();
			const plate = rp < 0.08 ? null : rp < 0.36 ? pick(r, REPEAT_POOL) : randomPlate(r);
			const statusRoll = r();
			hist.push({
				camera: cam(camId),
				zone: zoneOf(camId),
				plate,
				vehicleType: r() < 0.68 ? 'motor' : 'mobil',
				vehicleColor: pick(r, COLORS),
				detectedAt: iso(t),
				confidence: statusRoll < 0.07 ? 0.4 + r() * 0.18 : 0.62 + r() * 0.36,
				destination: weighted(r, destWeights),
				r,
				withTrail: false,
				status: statusRoll < 0.07 ? 'dicatat' : statusRoll < 0.17 ? 'ditolak' : 'ditutup',
				outcome: weighted(r, [['dipindahkan', 45], ['teguran', 40], ['sanksi', 15]] as [Outcome, number][]),
				durMin: zoneOf(camId).thresholdMin + 2 + Math.floor(r() ** 1.6 * 32),
				escalated: r() < 0.05
			});
		}
	}
	// pelanggar berulang yang dipakai di deck: AB 1234 XY
	const featured = [
		{ days: 5, cam: 'K01', dur: 18, outcome: 'teguran' as Outcome, hm: [7, 48] },
		{ days: 12, cam: 'K03', dur: 12, outcome: 'teguran' as Outcome, hm: [8, 30] },
		{ days: 40, cam: 'K01', dur: 9, outcome: 'dipindahkan' as Outcome, hm: [17, 55] }
	];
	for (const f of featured) {
		const t = new Date(today0.getTime() - f.days * 86400000);
		t.setHours(f.hm[0], f.hm[1]);
		hist.push({
			camera: cam(f.cam), zone: zoneOf(f.cam), plate: 'AB 1234 XY', vehicleType: 'mobil', vehicleColor: 'Hitam',
			detectedAt: iso(t), confidence: 0.9, destination: 'Warung', r, withTrail: false,
			status: 'ditutup', outcome: f.outcome, durMin: f.dur, escalated: false
		});
	}
	hist.sort((a, b) => a.detectedAt.localeCompare(b.detectedAt));
	for (const h of hist) {
		const c = newCase(state, { ...h, seq: state.nextSeq++ });
		const end = addMin(h.detectedAt, h.durMin);
		if (h.status === 'dicatat') {
			c.status = 'dicatat';
			c.level = 'rendah';
			c.closedAt = addMin(h.detectedAt, h.zone.thresholdMin);
			c.events.push(ev(c.closedAt, 'Sistem', 'sistem', 'Confidence rendah: dicatat, tidak diteruskan'));
		} else if (h.status === 'ditolak') {
			c.status = 'ditolak';
			c.level = 'menengah';
			c.closedAt = addMin(h.detectedAt, h.zone.thresholdMin + 2);
			c.rejectReason = pick(r, ['Kendaraan dinas', 'Bongkar muat sesuai izin', 'Salah deteksi (bayangan)', 'Kendaraan darurat']);
			c.events.push(ev(c.closedAt, 'Operator OP-01', 'operator', `Ditolak: ${c.rejectReason}`));
		} else {
			const o = officerFor({ officers, cases: [] }, h.camera.id)!;
			c.officerId = o.id;
			c.sentAt = addMin(h.detectedAt, h.zone.thresholdMin + 1);
			if (c.level === 'menengah') c.events.push(ev(c.sentAt, 'Operator OP-01', 'operator', 'Divalidasi, dikirim ke petugas'));
			c.events.push(ev(c.sentAt, 'Sistem', 'sistem', `Notifikasi ke ${o.code}, dengan bukti dan arah pengendara`));
			c.status = 'ditutup';
			c.outcome = h.escalated ? 'sanksi' : h.outcome;
			c.closedAt = end;
			if (h.escalated) {
				c.escalation = { status: 'selesai', reason: 'Pengendara tidak kooperatif', openedAt: addMin(end, -6), handledBy: 'Pimpinan Security', note: 'Sanksi diberikan bersama tim' };
				c.events.push(ev(addMin(end, -6), o.code, 'petugas', 'Eskalasi: pengendara tidak kooperatif'));
			}
			c.events.push(ev(end, o.code, 'petugas', `${OUTCOME_LABEL[c.outcome]}, kasus ditutup`));
		}
		state.cases.push(c);
	}

	// --- kasus hari ini (relatif terhadap waktu sekarang) ---
	type Today = {
		off: number; cam: string; plate: string | null; type: VehicleType; conf: number; dest: Destination;
		status: 'validasi' | 'dikirim' | 'ditolak' | 'dicatat' | 'eskalasi-menunggu' | 'eskalasi-ditangani' | 'ditutup';
		outcome?: Outcome; ack?: boolean;
	};
	const today: Today[] = [
		{ off: 170, cam: 'K02', plate: 'AB 1987 PQ', type: 'mobil', conf: 0.91, dest: 'Toko', status: 'ditutup', outcome: 'sanksi' },
		{ off: 150, cam: 'K07', plate: 'AB 6630 LM', type: 'motor', conf: 0.88, dest: 'Kafe', status: 'ditutup', outcome: 'teguran' },
		{ off: 120, cam: 'K06', plate: 'AB 4521 JK', type: 'motor', conf: 0.72, dest: 'Warung', status: 'ditutup', outcome: 'dipindahkan' },
		{ off: 91, cam: 'K03', plate: 'AB 2210 GH', type: 'mobil', conf: 0.9, dest: 'Toko', status: 'eskalasi-ditangani' },
		{ off: 66, cam: 'K01', plate: 'AB 7781 KD', type: 'mobil', conf: 0.93, dest: 'Warung', status: 'eskalasi-menunggu' },
		{ off: 55, cam: 'K04', plate: 'AB 3456 BC', type: 'mobil', conf: 0.67, dest: 'Toko', status: 'ditolak' },
		{ off: 46, cam: 'K07', plate: null, type: 'motor', conf: 0.66, dest: 'Sekolah', status: 'dikirim', ack: true },
		{ off: 35, cam: 'K08', plate: 'AB 5521 FG', type: 'motor', conf: 0.44, dest: 'Kafe', status: 'dicatat' },
		{ off: 28, cam: 'K01', plate: 'AB 9012 ZA', type: 'motor', conf: 0.93, dest: 'Kafe', status: 'dikirim' },
		{ off: 21, cam: 'K03', plate: 'AB 5678 YZ', type: 'mobil', conf: 0.71, dest: 'Toko', status: 'validasi' },
		{ off: 14, cam: 'K01', plate: 'AB 1234 XY', type: 'mobil', conf: 0.74, dest: 'Warung', status: 'validasi' },
		{ off: 10, cam: 'K06', plate: 'AB 8842 RS', type: 'motor', conf: 0.63, dest: 'Warung', status: 'validasi' }
	];
	for (const t of today) {
		const camera = cam(t.cam);
		const zone = zoneOf(t.cam);
		const detectedAt = addMin(now, -t.off);
		const c = newCase(state, {
			seq: state.nextSeq++, camera, zone, plate: t.plate, vehicleType: t.type, vehicleColor: pick(r, COLORS),
			detectedAt, confidence: t.conf, destination: t.dest, r, withTrail: true
		});
		const crossAt = addMin(detectedAt, zone.thresholdMin);
		const sentAt = addMin(crossAt, 1.5);
		if (t.status === 'validasi' || t.status === 'dicatat') {
			if (t.status === 'validasi') c.events.push(ev(crossAt, 'Sistem', 'sistem', 'Masuk antrean validasi operator'));
			else {
				c.closedAt = crossAt;
				c.events.push(ev(crossAt, 'Sistem', 'sistem', 'Confidence rendah: dicatat, tidak diteruskan'));
			}
		} else if (t.status === 'ditolak') {
			c.status = 'ditolak';
			c.rejectReason = 'Bongkar muat sesuai izin';
			c.closedAt = sentAt;
			c.events.push(ev(sentAt, 'Operator OP-02', 'operator', `Ditolak: ${c.rejectReason}`));
		} else {
			if (c.level === 'menengah') c.events.push(ev(addMin(crossAt, 1.2), 'Operator OP-02', 'operator', 'Divalidasi, dikirim ke petugas'));
			dispatchToOfficer(state, c, sentAt);
			const officer = officers.find((o) => o.id === c.officerId)!;
			if (t.ack || t.status !== 'dikirim') {
				c.acknowledgedAt = addMin(sentAt, 1);
				c.events.push(ev(c.acknowledgedAt, officer.code, 'petugas', 'Notifikasi dibuka, menuju lokasi'));
			}
			if (t.status === 'ditutup') {
				c.status = 'ditutup';
				c.outcome = t.outcome!;
				c.closedAt = addMin(sentAt, 7);
				c.note = t.outcome === 'sanksi' ? 'Pengendara menerima surat sanksi' : null;
				c.photos = ['bukti-lapangan'];
				c.trail.push(returnPoint(c.trail, addMin(c.closedAt, -1)));
				c.events.push(ev(c.closedAt, officer.code, 'petugas', `${OUTCOME_LABEL[t.outcome!]}, foto terlampir, kasus ditutup`));
			}
			if (t.status.startsWith('eskalasi')) {
				const at = addMin(sentAt, 6);
				c.status = 'eskalasi';
				c.escalation = { status: 'menunggu', reason: 'Pengendara tidak kooperatif', openedAt: at, handledBy: null, note: null };
				c.events.push(ev(at, officer.code, 'petugas', 'Eskalasi ke Pimpinan Security: pengendara tidak kooperatif'));
				if (t.status === 'eskalasi-ditangani') {
					c.escalation.status = 'ditangani';
					c.escalation.handledBy = 'Pimpinan Security';
					c.escalation.note = 'Tim tambahan dikerahkan';
					c.events.push(ev(addMin(at, 3), 'Pimpinan Security', 'pimpinan', 'Eskalasi ditangani: tim tambahan dikerahkan'));
				}
			}
		}
		state.cases.push(c);
	}

	// kendaraan yang sedang berhenti (belum lewat ambang) untuk video wall
	state.tracked = [
		makeTracked(state, 'K01', r, 40, 75),
		makeTracked(state, 'K03', r, 160, null),
		makeTracked(state, 'K07', r, 95, null)
	];
	return state;
}

function makeTracked(state: AppState, cameraId: string, r: Rng, elapsed = 0, leaveAt: number | null = null): TrackedVehicle {
	const zone = state.zones.find((z) => z.cameraId === cameraId);
	const rp = r();
	return {
		id: `T${Math.floor(r() * 1e9).toString(36)}`,
		cameraId,
		plate: rp < 0.1 ? null : rp < 0.3 ? pick(r, REPEAT_POOL) : randomPlate(r),
		vehicleType: r() < 0.65 ? 'motor' : 'mobil',
		vehicleColor: pick(r, COLORS),
		elapsedSec: elapsed,
		leaveAtSec: leaveAt,
		bbox: bboxInZone(zone, r)
	};
}

// ---------- simulasi waktu nyata ----------
/** Majukan simulasi. `dtSec` detik dunia nyata sejak tick sebelumnya. Mengembalikan true bila ada perubahan diskrit (kasus baru). */
export function tick(state: AppState, nowDate: Date, dtSec: number, r: Rng = Math.random): boolean {
	state.now = iso(nowDate);
	if (!state.sim.running) return false;
	let changed = false;
	const zoneOf = (id: string) => state.zones.find((z) => z.cameraId === id);
	const keep: TrackedVehicle[] = [];
	for (const t of state.tracked) {
		t.elapsedSec += dtSec * state.sim.speed;
		const zone = zoneOf(t.cameraId);
		if (!zone || !zone.active) continue;
		if (t.leaveAtSec !== null && t.elapsedSec >= t.leaveAtSec) continue; // berhenti sesaat → tidak dihitung
		if (t.elapsedSec >= zone.thresholdMin * 60) {
			if (t.plate && zone.exemptPlates.includes(t.plate)) continue; // plat dikecualikan
			createCaseFromTracked(state, t, nowDate, r);
			changed = true;
			continue;
		}
		keep.push(t);
	}
	state.tracked = keep;
	if (state.sim.autoOfficer) changed = autoOfficerStep(state, nowDate, r) || changed;
	// kendaraan baru berhenti di zona
	const eligible = state.cameras.filter(
		(c) => c.status === 'online' && zoneOf(c.id)?.active && state.tracked.filter((t) => t.cameraId === c.id).length < 2
	);
	if (eligible.length && r() < dtSec / 14) {
		const camW: [string, number][] = eligible.map((c) => [c.id, c.id === 'K01' ? 4 : c.id === 'K03' || c.id === 'K07' ? 2.5 : 1]);
		const camId = weighted(r, camW);
		const zone = zoneOf(camId)!;
		const leave = r() < 0.4 ? 20 + r() * (zone.thresholdMin * 60 - 40) : null;
		state.tracked.push(makeTracked(state, camId, r, 0, leave));
	}
	return changed;
}

/** Petugas virtual untuk demo tanpa aplikasi petugas: buka notifikasi → tindak / eskalasi */
function autoOfficerStep(state: AppState, nowDate: Date, r: Rng): boolean {
	const nowMs = nowDate.getTime();
	let changed = false;
	for (const c of state.cases) {
		if (c.status !== 'dikirim' || !c.officerId || !c.sentAt) continue;
		const since = (nowMs - new Date(c.sentAt).getTime()) / 1000;
		if (!c.acknowledgedAt && since > 20) {
			applyAction(state, { type: 'acknowledge', id: c.id, officerId: c.officerId }, nowDate);
			changed = true;
		} else if (c.acknowledgedAt && (nowMs - new Date(c.acknowledgedAt).getTime()) / 1000 > 60 && r() < 0.3) {
			if (r() < 0.12) applyAction(state, { type: 'escalate', id: c.id, officerId: c.officerId, reason: 'Pengendara tidak kooperatif' }, nowDate);
			else {
				const outcome = weighted<Outcome>(r, [['dipindahkan', 50], ['teguran', 38], ['sanksi', 12]]);
				applyAction(state, { type: 'resolve', id: c.id, officerId: c.officerId, outcome, note: 'Petugas virtual (demo)' }, nowDate);
			}
			changed = true;
		}
	}
	return changed;
}

function createCaseFromTracked(state: AppState, t: TrackedVehicle, nowDate: Date, r: Rng, forceLevel?: ConfidenceLevel) {
	const camera = state.cameras.find((c) => c.id === t.cameraId)!;
	const zone = state.zones.find((z) => z.cameraId === t.cameraId)!;
	const lvl = forceLevel ?? weighted<ConfidenceLevel>(r, [['tinggi', 45], ['menengah', 42], ['rendah', 13]]);
	const { high, medium } = state.thresholds;
	let conf = lvl === 'tinggi' ? high + r() * (0.99 - high) : lvl === 'menengah' ? medium + r() * (high - medium - 0.01) : 0.3 + r() * (medium - 0.31);
	if (!t.plate) conf = Math.min(conf, high - 0.02); // plat tidak terbaca tidak dikirim otomatis
	const now = iso(nowDate);
	const detectedAt = addMin(now, -zone.thresholdMin);
	const c = newCase(state, {
		seq: state.nextSeq++, camera, zone, plate: t.plate, vehicleType: t.vehicleType, vehicleColor: t.vehicleColor,
		detectedAt, confidence: conf, destination: weighted(r, DESTINATION_LIST.map((d, i) => [d, [35, 28, 20, 12, 5][i]] as [Destination, number])),
		r, withTrail: true
	});
	c.bbox = t.bbox;
	c.events[1].at = now;
	if (c.status === 'dikirim') {
		c.events.push(ev(now, 'Sistem', 'sistem', 'Confidence tinggi: dikirim otomatis tanpa validasi operator'));
		dispatchToOfficer(state, c, now);
	} else if (c.status === 'validasi') {
		c.events.push(ev(now, 'Sistem', 'sistem', 'Masuk antrean validasi operator'));
	} else {
		c.closedAt = now;
		c.events.push(ev(now, 'Sistem', 'sistem', 'Confidence rendah: dicatat, tidak diteruskan'));
	}
	state.cases.push(c);
	return c;
}

// ---------- reducer ----------
export class ActionError extends Error {}

export function applyAction(state: AppState, a: Action, nowDate: Date = new Date(), r: Rng = Math.random): AppState {
	const now = iso(nowDate);
	const find = (id: string) => {
		const c = state.cases.find((x) => x.id === id);
		if (!c) throw new ActionError(`Kasus #${id} tidak ditemukan`);
		return c;
	};
	const officer = (id: string) => state.officers.find((o) => o.id === id);

	switch (a.type) {
		case 'validate': {
			const c = find(a.id);
			if (c.status !== 'validasi') throw new ActionError('Kasus sudah diproses');
			c.events.push(ev(now, a.by, 'operator', 'Divalidasi, dikirim ke petugas'));
			dispatchToOfficer(state, c, now);
			break;
		}
		case 'reject': {
			const c = find(a.id);
			if (c.status !== 'validasi') throw new ActionError('Kasus sudah diproses');
			c.status = 'ditolak';
			c.rejectReason = a.reason;
			c.closedAt = now;
			c.events.push(ev(now, a.by, 'operator', `Ditolak: ${a.reason}`));
			break;
		}
		case 'acknowledge': {
			const c = find(a.id);
			if (c.acknowledgedAt) break;
			c.acknowledgedAt = now;
			c.events.push(ev(now, officer(a.officerId)?.code ?? a.officerId, 'petugas', 'Notifikasi dibuka, menuju lokasi'));
			break;
		}
		case 'resolve': {
			const c = find(a.id);
			if (c.status !== 'dikirim') throw new ActionError('Kasus tidak dalam status dikirim');
			const o = officer(a.officerId);
			c.status = 'ditutup';
			c.outcome = a.outcome;
			c.note = a.note?.trim() || null;
			if (a.photo) c.photos.push(a.photo);
			c.closedAt = now;
			if (c.trail.length && !c.trail.some((p) => p.label === 'Kembali ke kendaraan')) c.trail.push(returnPoint(c.trail, now));
			c.events.push(ev(now, o?.code ?? a.officerId, 'petugas', `${OUTCOME_LABEL[a.outcome]}${a.photo ? ', foto terlampir' : ''}, kasus ditutup${c.note ? ` — "${c.note}"` : ''}`));
			break;
		}
		case 'escalate': {
			const c = find(a.id);
			if (c.status !== 'dikirim') throw new ActionError('Kasus tidak dalam status dikirim');
			const o = officer(a.officerId);
			c.status = 'eskalasi';
			if (a.photo) c.photos.push(a.photo);
			c.escalation = { status: 'menunggu', reason: a.reason, openedAt: now, handledBy: null, note: null };
			c.events.push(ev(now, o?.code ?? a.officerId, 'petugas', `Eskalasi ke Pimpinan Security: ${a.reason}`));
			break;
		}
		case 'escalation-update': {
			const c = find(a.id);
			if (!c.escalation) throw new ActionError('Kasus tidak dieskalasi');
			c.escalation.status = a.status;
			c.escalation.handledBy = a.by;
			if (a.note) c.escalation.note = a.note;
			if (a.status === 'selesai') {
				c.status = 'ditutup';
				c.outcome = a.outcome ?? 'sanksi';
				c.closedAt = now;
				if (c.trail.length && !c.trail.some((p) => p.label === 'Kembali ke kendaraan')) c.trail.push(returnPoint(c.trail, now));
				c.events.push(ev(now, a.by, 'pimpinan', `Eskalasi selesai: ${OUTCOME_LABEL[c.outcome].toLowerCase()}${a.note ? ` — "${a.note}"` : ''}`));
			} else {
				c.events.push(ev(now, a.by, 'pimpinan', `Eskalasi ditangani${a.note ? `: ${a.note}` : ''}`));
			}
			break;
		}
		case 'reassign': {
			const c = find(a.id);
			const o = officer(a.officerId);
			if (!o) throw new ActionError('Petugas tidak ditemukan');
			c.officerId = o.id;
			c.acknowledgedAt = null;
			c.events.push(ev(now, a.by, 'pimpinan', `Dialihkan ke ${o.code} (${o.name})`));
			break;
		}
		case 'camera-save': {
			const cam = a.camera;
			const id = cam.id.trim().toUpperCase();
			if (!/^K\d{2,3}$/.test(id)) throw new ActionError('ID kamera harus berformat K01, K13, …');
			if (!cam.label.trim() || !cam.location.trim()) throw new ActionError('Nama area dan lokasi wajib diisi');
			if (!/^(rtsp|rtsps|http|https):\/\/\S+$/i.test(cam.streamUrl.trim())) throw new ActionError('URL stream harus diawali rtsp://, rtsps://, http:// atau https://');
			const i = state.cameras.findIndex((c) => c.id === id);
			const clean: Camera = {
				...cam,
				id,
				label: cam.label.trim(),
				location: cam.location.trim(),
				// Kredensial RTSP tidak disimpan di state yang dikirim ke klien; produksi: vault Data Hub
				streamUrl: maskStreamUrl(cam.streamUrl.trim()),
				mapX: Math.round(Math.max(0, Math.min(1000, cam.mapX))),
				mapY: Math.round(Math.max(0, Math.min(420, cam.mapY)))
			};
			if (i >= 0) {
				const prev = state.cameras[i];
				state.cameras[i] = { ...clean, registeredBy: prev.registeredBy, registeredAt: prev.registeredAt };
				if (clean.status !== 'online') state.tracked = state.tracked.filter((t) => t.cameraId !== id);
				const changes: string[] = [];
				if (prev.status !== clean.status) changes.push(`status ${prev.status} → ${clean.status}`);
				if (prev.streamUrl !== clean.streamUrl) changes.push('URL stream diganti');
				if (prev.label !== clean.label || prev.location !== clean.location) changes.push('nama/lokasi diubah');
				if (prev.mapX !== clean.mapX || prev.mapY !== clean.mapY) changes.push('posisi denah diubah');
				if (prev.resolution !== clean.resolution || prev.fps !== clean.fps || prev.brand !== clean.brand) changes.push('spesifikasi diubah');
				state.configLog.push(ev(now, a.by, 'admin', `Kamera ${id} diperbarui${changes.length ? `: ${changes.join(', ')}` : ''}`));
			} else {
				state.cameras.push({ ...clean, registeredBy: a.by, registeredAt: now });
				state.configLog.push(
					ev(now, a.by, 'admin', `Kamera ${id} (${clean.label}) didaftarkan: ${clean.brand} ${clean.resolution} @${clean.fps}fps, ${maskStreamUrl(clean.streamUrl)} — zona larangan belum diatur`)
				);
			}
			break;
		}
		case 'zone-save': {
			const i = state.zones.findIndex((z) => z.id === a.zone.id);
			if (i >= 0) state.zones[i] = a.zone;
			else state.zones.push(a.zone);
			state.configLog.push(
				ev(now, a.by, 'supervisor', `${a.zone.name} (${a.zone.cameraId}) disimpan: ambang ${a.zone.thresholdMin} mnt, ${a.zone.activeFrom}–${a.zone.activeTo}, ${a.zone.polygon.length} titik${a.zone.active ? '' : ', nonaktif'}`)
			);
			break;
		}
		case 'zone-delete': {
			const z = state.zones.find((x) => x.id === a.zoneId);
			state.zones = state.zones.filter((x) => x.id !== a.zoneId);
			state.tracked = state.tracked.filter((t) => t.cameraId !== z?.cameraId);
			if (z) state.configLog.push(ev(now, a.by, 'supervisor', `Zona ${z.name} (${z.cameraId}) dihapus`));
			break;
		}
		case 'thresholds-save': {
			const { high, medium } = a.thresholds;
			if (!(high > medium && medium > 0 && high <= 1)) throw new ActionError('Ambang tinggi harus lebih besar dari menengah');
			state.thresholds = { high, medium };
			state.configLog.push(ev(now, a.by, 'supervisor', `Ambang confidence diubah: tinggi ≥ ${Math.round(high * 100)}%, menengah ≥ ${Math.round(medium * 100)}%`));
			break;
		}
		case 'tariff-save': {
			state.tariff = { ...a.tariff, updatedBy: a.by };
			state.configLog.push(
				ev(now, a.by, 'dishub', `Skema tarif diubah: motor Rp${a.tariff.motor.rate} ${a.tariff.motor.unit}, mobil Rp${a.tariff.mobil.rate} ${a.tariff.mobil.unit}, berlaku ${a.tariff.effectiveSince}`)
			);
			break;
		}
		case 'officer-duty': {
			const o = officer(a.officerId);
			if (o) o.onDuty = a.onDuty;
			break;
		}
		case 'sim': {
			if (a.running !== undefined) state.sim.running = a.running;
			if (a.speed !== undefined) state.sim.speed = Math.max(1, Math.min(120, a.speed));
			if (a.autoOfficer !== undefined) state.sim.autoOfficer = a.autoOfficer;
			break;
		}
		case 'inject': {
			const online = state.cameras.filter((c) => c.status === 'online' && state.zones.find((z) => z.cameraId === c.id)?.active);
			const camId = a.cameraId ?? pick(r, online).id;
			const t = makeTracked(state, camId, r);
			createCaseFromTracked(state, t, nowDate, r, a.level);
			break;
		}
		case 'reset':
			return createInitialState(nowDate);
	}
	state.version++;
	return state;
}
