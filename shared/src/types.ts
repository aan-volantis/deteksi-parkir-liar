// Domain model — Deteksi Parkir Liar (Volantis Ontology)
// Relasi: Kamera → Zona → Kasus pelanggaran → Plat → Jejak pergerakan → Tarif → Petugas

export type Role = 'operator' | 'supervisor' | 'pimpinan' | 'eksekutif' | 'dishub' | 'admin' | 'petugas';

export type VehicleType = 'motor' | 'mobil';
export type ConfidenceLevel = 'tinggi' | 'menengah' | 'rendah';

/**
 * validasi : confidence menengah, menunggu operator
 * dikirim  : terverifikasi, sudah dikirim ke petugas (belum ditindak)
 * eskalasi : petugas mengeskalasi ke Pimpinan Security
 * ditutup  : tindakan selesai (dipindahkan / teguran / sanksi)
 * ditolak  : ditolak operator (tetap tercatat di audit trail)
 * dicatat  : confidence rendah, dicatat tidak diteruskan
 */
export type CaseStatus = 'validasi' | 'dikirim' | 'eskalasi' | 'ditutup' | 'ditolak' | 'dicatat';
export type Outcome = 'dipindahkan' | 'teguran' | 'sanksi';
export type EscalationStatus = 'menunggu' | 'ditangani' | 'selesai';
export type Destination = 'Warung' | 'Toko' | 'Kafe' | 'Sekolah' | 'Stasiun';
export type ActorType = 'sistem' | 'operator' | 'petugas' | 'pimpinan' | 'dishub' | 'supervisor' | 'admin';
export type CameraStatus = 'online' | 'offline' | 'pemeliharaan';

export interface Camera {
	id: string; // K01
	label: string; // Zona A / Pintu utara
	location: string;
	/** online = stream aktif · offline = sinyal hilang · pemeliharaan = dinonaktifkan admin */
	status: CameraStatus;
	/** Stream CCTV yang ada (bebas brand): RTSP/HLS/HTTP */
	streamUrl: string;
	brand: string;
	resolution: string; // "1920x1080"
	fps: number;
	registeredBy: string;
	registeredAt: string;
	/** Posisi pada denah skematik (viewBox 1000×420) */
	mapX: number;
	mapY: number;
}

export interface Zone {
	id: string;
	cameraId: string;
	name: string;
	/** Polygon ternormalisasi (0..1) di atas tampilan kamera */
	polygon: [number, number][];
	thresholdMin: number;
	activeFrom: string; // "06:00"
	activeTo: string; // "22:00"
	exemptPlates: string[];
	active: boolean;
}

export interface Officer {
	id: string;
	code: string; // Petugas A
	name: string;
	area: string;
	cameraIds: string[];
	onDuty: boolean;
}

export interface TrailPoint {
	at: string; // ISO
	cameraId: string;
	label: string;
	x: number; // koordinat denah
	y: number;
}

export interface AuditEvent {
	at: string;
	actor: string;
	actorType: ActorType;
	text: string;
}

export interface Escalation {
	status: EscalationStatus;
	reason: string;
	openedAt: string;
	handledBy: string | null;
	note: string | null;
}

export interface ViolationCase {
	id: string; // "0412"
	cameraId: string;
	zoneId: string;
	plate: string | null; // null = plat tidak terbaca
	vehicleType: VehicleType;
	vehicleColor: string;
	/** Kendaraan masuk zona larangan */
	detectedAt: string;
	thresholdMin: number;
	confidence: number; // 0..1
	level: ConfidenceLevel;
	status: CaseStatus;
	officerId: string | null;
	acknowledgedAt: string | null;
	sentAt: string | null;
	closedAt: string | null;
	outcome: Outcome | null;
	note: string | null;
	photos: string[];
	rejectReason: string | null;
	escalation: Escalation | null;
	destination: Destination | null;
	trail: TrailPoint[];
	/** Bounding box ternormalisasi di frame kamera [x, y, w, h] */
	bbox: [number, number, number, number];
	events: AuditEvent[];
}

/** Kendaraan yang sedang berhenti di zona tapi belum lewat ambang durasi */
export interface TrackedVehicle {
	id: string;
	cameraId: string;
	plate: string | null;
	vehicleType: VehicleType;
	vehicleColor: string;
	elapsedSec: number; // waktu simulasi
	leaveAtSec: number | null; // berhenti sesaat → pergi sebelum ambang
	bbox: [number, number, number, number];
}

export interface TariffItem {
	rate: number;
	unit: 'per masuk' | 'per jam';
}

export interface Tariff {
	motor: TariffItem;
	mobil: TariffItem;
	effectiveSince: string; // YYYY-MM-DD
	updatedBy: string;
}

export interface Thresholds {
	high: number; // ≥ high → langsung ke petugas
	medium: number; // ≥ medium → antrean operator; di bawahnya dicatat
}

export interface SimSettings {
	running: boolean;
	/** Faktor percepatan waktu untuk hitung durasi kendaraan yang belum lewat ambang */
	speed: number;
	/** Demo tanpa HP: petugas virtual menindak kasus yang dikirim */
	autoOfficer: boolean;
}

export interface AppState {
	version: number;
	now: string;
	site: string;
	cameras: Camera[];
	zones: Zone[];
	officers: Officer[];
	cases: ViolationCase[];
	tracked: TrackedVehicle[];
	tariff: Tariff;
	thresholds: Thresholds;
	retentionDays: number;
	nextSeq: number;
	sim: SimSettings;
	/** Log konfigurasi (zona, tarif, ambang) — bagian dari audit governance */
	configLog: AuditEvent[];
}

export type Action =
	| { type: 'validate'; id: string; by: string }
	| { type: 'reject'; id: string; by: string; reason: string }
	| { type: 'acknowledge'; id: string; officerId: string }
	| { type: 'resolve'; id: string; officerId: string; outcome: Outcome; note?: string; photo?: string }
	| { type: 'escalate'; id: string; officerId: string; reason: string; photo?: string }
	| { type: 'escalation-update'; id: string; by: string; status: EscalationStatus; note?: string; outcome?: Outcome }
	| { type: 'reassign'; id: string; by: string; officerId: string }
	| { type: 'camera-save'; by: string; camera: Camera }
	| { type: 'zone-save'; by: string; zone: Zone }
	| { type: 'zone-delete'; by: string; zoneId: string }
	| { type: 'thresholds-save'; by: string; thresholds: Thresholds }
	| { type: 'tariff-save'; by: string; tariff: Omit<Tariff, 'updatedBy'> }
	| { type: 'officer-duty'; officerId: string; onDuty: boolean }
	| { type: 'sim'; running?: boolean; speed?: number; autoOfficer?: boolean }
	| { type: 'inject'; level?: ConfidenceLevel; cameraId?: string }
	| { type: 'reset' };
