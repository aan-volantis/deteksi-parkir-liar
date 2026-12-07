import { goto } from '$app/navigation';
import { ROLES, SyncClient, type Action, type AppState, type Role, type SyncMode } from '$shared';

export interface Toast {
	id: number;
	kind: 'ok' | 'err' | 'info';
	text: string;
}

const ROLE_KEY = 'parkir.role';

function storage() {
	try {
		return window.localStorage;
	} catch {
		return null;
	}
}

/** Alamat mock API. Override dengan VITE_API_URL; default: host yang sama, port 8787. */
function apiBase(): string | null {
	const env = import.meta.env.VITE_API_URL as string | undefined;
	if (env) return env.replace(/\/$/, '');
	if (location.protocol === 'https:') return null; // pratinjau statis → mode lokal
	return `${location.protocol}//${location.hostname}:8787`;
}

class AppStore {
	state = $state.raw<AppState | null>(null);
	mode = $state<SyncMode>('menghubungkan');
	connected = $state(false);
	role = $state<Role>('operator');
	toasts = $state<Toast[]>([]);
	private client: SyncClient | null = null;
	private seq = 0;

	get roleDef() {
		return ROLES.find((r) => r.id === this.role)!;
	}

	init() {
		if (this.client) return;
		const saved = storage()?.getItem(ROLE_KEY) as Role | null;
		if (saved && ROLES.some((r) => r.id === saved)) this.role = saved;
		this.client = new SyncClient(apiBase(), (s, mode, connected) => {
			this.state = s;
			this.mode = mode;
			this.connected = connected;
		}, 'full', true);
		this.client.start();
	}

	setRole(r: Role) {
		this.role = r;
		storage()?.setItem(ROLE_KEY, r);
	}

	photoUrl(p: string) {
		return this.client?.photoUrl(p) ?? null;
	}

	async act(action: Action, ok?: string): Promise<boolean> {
		try {
			await this.client?.dispatch(action);
			if (ok) this.toast('ok', ok);
			return true;
		} catch (e) {
			this.toast('err', e instanceof Error ? e.message : String(e));
			return false;
		}
	}

	toast(kind: Toast['kind'], text: string) {
		const id = ++this.seq;
		this.toasts = [...this.toasts, { id, kind, text }];
		setTimeout(() => (this.toasts = this.toasts.filter((t) => t.id !== id)), 3800);
	}
}

export const app = new AppStore();

/** Bangun href yang benar untuk mode router pathname maupun hash (pratinjau statis). */
export const href = (path: string) => (__HASH_ROUTER__ ? `#${path}` : path);
export const go = (path: string) => goto(href(path));
