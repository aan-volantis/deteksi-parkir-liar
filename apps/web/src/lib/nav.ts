import type { Role, ScreenId } from '$shared';
import {
	Cctv, MonitorPlay, ListChecks, Search, Shapes, ShieldAlert, Footprints, FileClock, LayoutDashboard, Wallet, Workflow
} from '@lucide/svelte';
import type { Component } from 'svelte';

export interface NavItem {
	screen: ScreenId;
	path: string;
	label: string;
	icon: Component<{ class?: string }>;
	group: string;
}

export const NAV: NavItem[] = [
	{ screen: 'video-wall', path: '/operator/video-wall', label: 'Video wall', icon: MonitorPlay, group: 'Command Center' },
	{ screen: 'antrean', path: '/operator/antrean', label: 'Antrean pelanggaran', icon: ListChecks, group: 'Command Center' },
	{ screen: 'riwayat-plat', path: '/riwayat-plat', label: 'Riwayat plat', icon: Search, group: 'Command Center' },
	{ screen: 'konfigurasi', path: '/operator/konfigurasi', label: 'Zona & ambang', icon: Shapes, group: 'Command Center' },
	{ screen: 'pimpinan', path: '/pimpinan', label: 'Dashboard pimpinan', icon: ShieldAlert, group: 'Pimpinan Security' },
	{ screen: 'pergerakan', path: '/pergerakan', label: 'Pergerakan pengendara', icon: Footprints, group: 'Pimpinan Security' },
	{ screen: 'audit', path: '/audit', label: 'Audit trail', icon: FileClock, group: 'Pimpinan Security' },
	{ screen: 'eksekutif', path: '/eksekutif', label: 'Dashboard eksekutif', icon: LayoutDashboard, group: 'Eksekutif' },
	{ screen: 'tarif', path: '/tarif', label: 'Skema tarif & PAD', icon: Wallet, group: 'Eksekutif' },
	{ screen: 'kamera', path: '/admin/kamera', label: 'Pendaftaran kamera', icon: Cctv, group: 'Admin Sistem' },
	{ screen: 'alur', path: '/alur', label: 'Alur sistem', icon: Workflow, group: 'Volantis OS' }
];

export const ROLE_HOME: Record<Role, string> = {
	operator: '/operator/video-wall',
	supervisor: '/operator/konfigurasi',
	pimpinan: '/pimpinan',
	eksekutif: '/eksekutif',
	dishub: '/eksekutif',
	admin: '/admin/kamera',
	petugas: '/'
};
