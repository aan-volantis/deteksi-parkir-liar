// Mock API — mensimulasikan Volantis OS (Data Hub → Models → Ontology → App Studio → Governance)
// untuk prototype. Tanpa dependensi: node:http + Server-Sent Events.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { randomUUID } from 'node:crypto';
import { networkInterfaces } from 'node:os';
import { ActionError, applyAction, createInitialState, tick } from '../../shared/src/engine.ts';
import { plateCases, repeatCount } from '../../shared/src/selectors.ts';
import type { Action, AppState } from '../../shared/src/types.ts';

const PORT = Number(process.env.PORT ?? 8787);
let state: AppState = createInitialState(new Date());
const photos = new Map<string, { mime: string; data: Buffer }>();
const clients = new Map<ServerResponse, 'full' | 'petugas'>();

function send(res: ServerResponse, event: string, data: unknown) {
	res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}
function broadcast(event: string, data?: unknown) {
	const full = event === 'snapshot' ? snapshot() : data;
	const light = event === 'snapshot' ? petugasSnapshot() : data;
	for (const [c, scope] of clients) send(c, event, scope === 'petugas' ? light : full);
}
const snapshot = () => state;
/** Snapshot ringan untuk aplikasi petugas: kasus 36 jam terakhir + riwayat plat terkait (30 hari) */
function petugasSnapshot(): AppState {
	const now = new Date(state.now).getTime();
	const recent = state.cases.filter((c) => now - new Date(c.detectedAt).getTime() < 36 * 3600e3);
	const plates = new Set(recent.map((c) => c.plate).filter(Boolean));
	const hist = state.cases
		.filter((c) => !recent.includes(c) && c.plate && plates.has(c.plate) && now - new Date(c.detectedAt).getTime() < 31 * 86400e3)
		.map((c) => ({ ...c, events: [], trail: [] }));
	return { ...state, cases: [...hist, ...recent], configLog: [] };
}
const tickPayload = () => ({ now: state.now, tracked: state.tracked, sim: state.sim });

// Simulasi: tick tiap detik. Snapshot penuh hanya dikirim saat ada perubahan diskrit.
let last = Date.now();
setInterval(() => {
	const now = Date.now();
	const changed = tick(state, new Date(now), (now - last) / 1000);
	last = now;
	if (changed) {
		state.version++;
		broadcast('snapshot');
	} else broadcast('tick', tickPayload());
}, 1000);

// Foto bukti dari aplikasi petugas disimpan terpisah agar snapshot tetap ringan
function extractPhoto(dataUrl: string | undefined): string | undefined {
	if (!dataUrl?.startsWith('data:')) return dataUrl;
	const m = /^data:([^;]+);base64,(.+)$/.exec(dataUrl);
	if (!m) return undefined;
	const id = randomUUID();
	photos.set(id, { mime: m[1], data: Buffer.from(m[2], 'base64') });
	return `/api/photo/${id}`;
}

async function readBody(req: IncomingMessage): Promise<string> {
	const chunks: Buffer[] = [];
	for await (const ch of req) chunks.push(ch as Buffer);
	return Buffer.concat(chunks).toString('utf8');
}

function cors(res: ServerResponse) {
	res.setHeader('Access-Control-Allow-Origin', '*');
	res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
	res.setHeader('Access-Control-Allow-Headers', 'content-type');
}
function json(res: ServerResponse, code: number, body: unknown) {
	res.writeHead(code, { 'content-type': 'application/json' });
	res.end(JSON.stringify(body));
}

const server = createServer(async (req, res) => {
	cors(res);
	const url = new URL(req.url ?? '/', 'http://x');
	try {
		if (req.method === 'OPTIONS') return void res.writeHead(204).end();
		if (req.method === 'GET' && url.pathname === '/api/health') return json(res, 200, { ok: true, version: state.version });
		const scope = url.searchParams.get('scope') === 'petugas' ? 'petugas' : 'full';
		const snap = () => (scope === 'petugas' ? petugasSnapshot() : snapshot());
		if (req.method === 'GET' && url.pathname === '/api/state') return json(res, 200, snap());
		if (req.method === 'GET' && url.pathname === '/api/stream') {
			res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
			res.write('retry: 2000\n\n');
			clients.set(res, scope);
			send(res, 'snapshot', snap());
			req.on('close', () => clients.delete(res));
			return;
		}
		if (req.method === 'GET' && url.pathname === '/api/plate') {
			const q = url.searchParams.get('q') ?? '';
			const cases = plateCases(state, q).map(({ events, trail, ...c }) => c);
			return json(res, 200, { plate: cases[0]?.plate ?? q.toUpperCase(), count30: cases[0] ? repeatCount(state, cases[0].plate) : 0, cases });
		}
		if (req.method === 'GET' && url.pathname.startsWith('/api/photo/')) {
			const p = photos.get(url.pathname.split('/').pop()!);
			if (!p) return json(res, 404, { error: 'Foto tidak ditemukan' });
			res.writeHead(200, { 'content-type': p.mime, 'cache-control': 'max-age=86400' });
			return void res.end(p.data);
		}
		if (req.method === 'POST' && url.pathname === '/api/action') {
			const action = JSON.parse(await readBody(req)) as Action;
			if (action.type === 'resolve' || action.type === 'escalate') action.photo = extractPhoto(action.photo);
			state = applyAction(state, action, new Date());
			if (action.type === 'reset') photos.clear();
			console.log(`[aksi] ${action.type}${'id' in action ? ` #${action.id}` : ''}`);
			broadcast('snapshot');
			return json(res, 200, { ok: true, state: snap() });
		}
		json(res, 404, { error: 'Tidak ditemukan' });
	} catch (e) {
		json(res, e instanceof ActionError ? 409 : 400, { error: e instanceof Error ? e.message : String(e) });
	}
});

server.listen(PORT, '0.0.0.0', () => {
	const ips = Object.values(networkInterfaces())
		.flat()
		.filter((i) => i && i.family === 'IPv4' && !i.internal)
		.map((i) => i!.address);
	console.log(`\n  Mock API Parkir Liar berjalan di http://localhost:${PORT}`);
	for (const ip of ips) console.log(`  Untuk aplikasi petugas (HP di jaringan sama): http://${ip}:${PORT}`);
	console.log('');
});
