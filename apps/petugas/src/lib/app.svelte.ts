import { goto } from '$app/navigation';
import { plateCases, repeatCount, SyncClient, type Action, type AppState, type Officer, type SyncMode, type ViolationCase } from '$shared';
import { notifyNewCase, isNative } from './native';

const KEY_OFFICER = 'petugas.officer';
const KEY_API = 'petugas.api';
const KEY_SEEN = 'petugas.seen';

function store() {
	try {
		return window.localStorage;
	} catch {
		return null;
	}
}

/** Alamat mock API default. Di Android isi alamat IP laptop yang menjalankan server (lihat README). */
export function defaultApi(): string {
	const env = import.meta.env.VITE_API_URL as string | undefined;
	if (env) return env.replace(/\/$/, '');
	if (isNative()) return 'http://192.168.1.10:8787';
	if (location.protocol === 'https:') return '';
	return `${location.protocol}//${location.hostname}:8787`;
}

export interface Banner {
	id: string;
	title: string;
	body: string;
}

class PetugasStore {
	state = $state.raw<AppState | null>(null);
	mode = $state<SyncMode>('menghubungkan');
	connected = $state(false);
	officerId = $state<string | null>(null);
	apiUrl = $state('');
	banner = $state<Banner | null>(null);
	toast = $state<string | null>(null);
	private client: SyncClient | null = null;
	private seen = new Set<string>();
	private primed = false;

	get officer(): Officer | null {
		return this.state?.officers.find((o) => o.id === this.officerId) ?? null;
	}

	/** Kasus terverifikasi yang ditugaskan ke petugas ini */
	get myCases(): ViolationCase[] {
		if (!this.state || !this.officerId) return [];
		return this.state.cases.filter((c) => c.officerId === this.officerId);
	}

	init() {
		if (this.client) return;
		const s = store();
		this.officerId = s?.getItem(KEY_OFFICER) ?? null;
		this.apiUrl = s?.getItem(KEY_API) ?? defaultApi();
		try {
			for (const id of JSON.parse(s?.getItem(KEY_SEEN) ?? '[]')) this.seen.add(id);
		} catch {
			/* abaikan */
		}
		this.connect();
	}

	connect() {
		this.client?.stop();
		this.primed = false;
		this.client = new SyncClient(
			this.apiUrl || null,
			(st, mode, connected) => {
				this.state = st;
				this.mode = mode;
				this.connected = connected;
				this.detectNew();
			},
			'petugas'
		);
		this.client.start();
	}

	setApi(url: string) {
		this.apiUrl = url.trim().replace(/\/$/, '');
		store()?.setItem(KEY_API, this.apiUrl);
		this.connect();
	}

	login(officerId: string) {
		this.officerId = officerId;
		store()?.setItem(KEY_OFFICER, officerId);
		this.primed = false;
		this.detectNew();
		go('/tugas');
	}

	logout() {
		this.officerId = null;
		store()?.removeItem(KEY_OFFICER);
		go('/');
	}

	/** Notifikasi real-time: kasus "dikirim" baru untuk petugas ini */
	private detectNew() {
		if (!this.state || !this.officerId) return;
		const fresh = this.myCases.filter((c) => c.status === 'dikirim' && !this.seen.has(c.id));
		for (const c of fresh) this.seen.add(c.id);
		if (fresh.length) store()?.setItem(KEY_SEEN, JSON.stringify([...this.seen].slice(-300)));
		if (!this.primed) {
			this.primed = true; // kasus yang sudah ada saat login tidak memicu notifikasi
			return;
		}
		for (const c of fresh) {
			const cam = this.state.cameras.find((x) => x.id === c.cameraId);
			const b = { id: c.id, title: `Pelanggaran terverifikasi · ${c.cameraId} ${cam?.label ?? ''}`, body: `${c.plate ?? 'Plat tidak terbaca'} · ${c.destination ? `pengendara → ${c.destination}` : ''}` };
			this.banner = b;
			setTimeout(() => {
				if (this.banner?.id === b.id) this.banner = null;
			}, 6000);
			notifyNewCase(b.id, b.title, b.body);
		}
	}

	/** Cek riwayat plat (live: tanya server agar mencakup seluruh masa retensi) */
	async lookupPlate(q: string): Promise<{ plate: string; count30: number; cases: Omit<ViolationCase, 'events' | 'trail'>[] }> {
		if (this.mode === 'live' && this.apiUrl) {
			const r = await fetch(`${this.apiUrl}/api/plate?q=${encodeURIComponent(q)}`);
			if (r.ok) return r.json();
		}
		const cases = this.state ? plateCases(this.state, q) : [];
		return { plate: cases[0]?.plate ?? q.toUpperCase(), count30: cases[0] && this.state ? repeatCount(this.state, cases[0].plate) : 0, cases };
	}

	photoUrl(p: string) {
		return this.client?.photoUrl(p) ?? null;
	}

	async act(action: Action, ok?: string): Promise<boolean> {
		try {
			await this.client?.dispatch(action);
			if (ok) this.flash(ok);
			return true;
		} catch (e) {
			this.flash(e instanceof Error ? e.message : String(e));
			return false;
		}
	}

	flash(text: string) {
		this.toast = text;
		setTimeout(() => {
			if (this.toast === text) this.toast = null;
		}, 3000);
	}
}

export const app = new PetugasStore();

export const href = (path: string) => (__HASH_ROUTER__ ? `#${path}` : path);
export const go = (path: string, opts?: { replaceState?: boolean }) => goto(href(path), opts);
