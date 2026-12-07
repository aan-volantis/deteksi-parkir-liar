// Klien sinkronisasi: mode "live" (mock API + SSE) atau "lokal" (simulasi di perangkat).
import { applyAction, createInitialState, tick } from './engine';
import type { Action, AppState } from './types';

export type SyncMode = 'menghubungkan' | 'live' | 'lokal';
export type SyncListener = (state: AppState, mode: SyncMode, connected: boolean) => void;

export class SyncClient {
	private state: AppState | null = null;
	private mode: SyncMode = 'menghubungkan';
	private connected = false;
	private es: EventSource | null = null;
	private timer: ReturnType<typeof setInterval> | null = null;
	private last = Date.now();

	constructor(
		private apiBase: string | null,
		private onChange: SyncListener,
		private scope: 'full' | 'petugas' = 'full',
		/** Mode lokal: aktifkan petugas virtual agar alur penindakan tetap berjalan tanpa HP */
		private localAutoOfficer = false
	) {}
	private q(path: string) {
		return `${this.apiBase}${path}${this.scope === 'petugas' ? '?scope=petugas' : ''}`;
	}

	get base() {
		return this.apiBase;
	}

	async start() {
		if (this.apiBase) {
			try {
				const ctrl = new AbortController();
				const to = setTimeout(() => ctrl.abort(), 2500);
				const res = await fetch(this.q('/api/state'), { signal: ctrl.signal });
				clearTimeout(to);
				if (!res.ok) throw new Error(String(res.status));
				this.state = (await res.json()) as AppState;
				this.mode = 'live';
				this.connected = true;
				this.emit(false);
				this.openStream();
				return;
			} catch {
				/* jatuh ke mode lokal */
			}
		}
		this.startLocal();
	}

	private openStream() {
		this.es = new EventSource(this.q('/api/stream'));
		this.es.addEventListener('snapshot', (e) => {
			this.state = JSON.parse((e as MessageEvent).data);
			this.connected = true;
			this.emit(false);
		});
		this.es.addEventListener('tick', (e) => {
			if (!this.state) return;
			const d = JSON.parse((e as MessageEvent).data) as Pick<AppState, 'now' | 'tracked' | 'sim'>;
			this.state = { ...this.state, now: d.now, tracked: d.tracked, sim: d.sim };
			this.connected = true;
			this.emit(false);
		});
		this.es.onerror = () => {
			this.connected = false;
			if (this.state) this.emit(false);
		};
	}

	private startLocal() {
		this.mode = 'lokal';
		this.connected = true;
		this.state = createInitialState(new Date());
		this.state.sim.autoOfficer = this.localAutoOfficer;
		this.emit(true);
		this.last = Date.now();
		this.timer = setInterval(() => {
			if (!this.state) return;
			const now = Date.now();
			tick(this.state, new Date(now), (now - this.last) / 1000);
			this.last = now;
			this.emit(true);
		}, 1000);
	}

	private emit(clone: boolean) {
		if (!this.state) return;
		this.onChange(clone ? structuredClone(this.state) : this.state, this.mode, this.connected);
	}

	async dispatch(action: Action): Promise<void> {
		if (!this.state) return;
		if (this.mode === 'live') {
			const res = await fetch(this.q('/api/action'), {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(action)
			});
			const body = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(body.error ?? `Gagal (${res.status})`);
			if (body.state) {
				this.state = body.state;
				this.emit(false);
			}
			return;
		}
		this.state = applyAction(this.state, action, new Date());
		if (action.type === 'reset') this.state.sim.autoOfficer = this.localAutoOfficer;
		this.emit(true);
	}

	photoUrl(p: string): string | null {
		if (p.startsWith('data:')) return p;
		if (p.startsWith('/api/') && this.apiBase) return this.apiBase + p;
		return null;
	}

	stop() {
		this.es?.close();
		if (this.timer) clearInterval(this.timer);
	}
}
