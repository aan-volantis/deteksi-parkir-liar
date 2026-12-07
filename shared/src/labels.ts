import type { CaseStatus, ConfidenceLevel, EscalationStatus, Role } from './types';

export const STATUS_LABEL: Record<CaseStatus, string> = {
	validasi: 'Validasi',
	dikirim: 'Dikirim',
	eskalasi: 'Eskalasi',
	ditutup: 'Ditutup',
	ditolak: 'Ditolak',
	dicatat: 'Dicatat'
};

export const LEVEL_LABEL: Record<ConfidenceLevel, string> = { tinggi: 'Tinggi', menengah: 'Menengah', rendah: 'Rendah' };
export const ESC_LABEL: Record<EscalationStatus, string> = { menunggu: 'Menunggu', ditangani: 'Ditangani', selesai: 'Selesai' };

export interface RoleDef {
	id: Role;
	label: string;
	actor: string; // nama aktor di audit trail
	instansi: string;
}

export const ROLES: RoleDef[] = [
	{ id: 'operator', label: 'Operator Command Center', actor: 'Operator OP-02', instansi: 'Command Center Pemkot' },
	{ id: 'supervisor', label: 'Supervisor Command Center', actor: 'Supervisor CC-01', instansi: 'Command Center Pemkot' },
	{ id: 'pimpinan', label: 'Pimpinan Security', actor: 'Pimpinan Security', instansi: 'Security Stasiun' },
	{ id: 'eksekutif', label: 'Kepala Stasiun', actor: 'Kepala Stasiun', instansi: 'Stasiun' },
	{ id: 'dishub', label: 'Kepala Dinas Perhubungan', actor: 'Dishub', instansi: 'Dishub Kota Yogyakarta' },
	{ id: 'admin', label: 'Admin Sistem', actor: 'Admin AD-01', instansi: 'Command Center Pemkot' }
];

/** Akses per peran (Access Control). Kunci = id layar. */
export type ScreenId = 'kamera' | 'video-wall' | 'antrean' | 'riwayat-plat' | 'konfigurasi' | 'pimpinan' | 'pergerakan' | 'audit' | 'eksekutif' | 'tarif' | 'alur';

export const ACCESS: Record<ScreenId, Role[]> = {
	kamera: ['admin'],
	'video-wall': ['operator', 'supervisor', 'pimpinan'],
	antrean: ['operator', 'supervisor'],
	'riwayat-plat': ['operator', 'supervisor', 'pimpinan'],
	konfigurasi: ['supervisor'],
	pimpinan: ['pimpinan'],
	pergerakan: ['operator', 'supervisor', 'pimpinan', 'eksekutif', 'dishub'],
	audit: ['pimpinan', 'supervisor', 'dishub'],
	eksekutif: ['eksekutif', 'dishub'],
	tarif: ['eksekutif', 'dishub'],
	alur: ['operator', 'supervisor', 'pimpinan', 'eksekutif', 'dishub', 'admin']
};

export const canAccess = (role: Role, screen: ScreenId) => ACCESS[screen].includes(role);
export const canEditTariff = (role: Role) => role === 'dishub';
/** Pola pergerakan agregat untuk kebijakan; operator & supervisor hanya melihat jejak per kasus */
export const canViewAggregateMovement = (role: Role) => role === 'pimpinan' || role === 'eksekutif' || role === 'dishub';
