<script lang="ts">
	import { page } from '$app/state';
	import { app, href, go } from '$lib/app.svelte';
	import { fmtDate, fmtTime, maskStreamUrl, nextCameraId, type Camera, type CameraStatus } from '$shared';
	import CameraFeed from '$sharedui/CameraFeed.svelte';
	import SiteMap from '$sharedui/SiteMap.svelte';
	import Guard from '$lib/components/ui/Guard.svelte';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Panel from '$lib/components/ui/Panel.svelte';
	import Pill from '$lib/components/ui/Pill.svelte';
	import { Plus, Search, PlugZap, CircleCheck, CircleX, Loader, Save, MapPin, ShieldCheck, ArrowRight } from '@lucide/svelte';

	const s = $derived(app.state!);
	const editId = $derived(page.params.id ?? null);
	const editing = $derived(editId ? (app.state?.cameras.find((c) => c.id === editId) ?? null) : null);
	const isNew = $derived(!editId);

	// --- daftar ---
	let q = $state('');
	let statusFilter = $state<'semua' | CameraStatus>('semua');
	const list = $derived(
		app.state
			? s.cameras.filter(
					(c) =>
						(statusFilter === 'semua' || c.status === statusFilter) &&
						(!q.trim() || `${c.id} ${c.label} ${c.location} ${c.brand}`.toLowerCase().includes(q.trim().toLowerCase()))
				)
			: []
	);
	const zoneState = (id: string) => {
		const z = s.zones.find((x) => x.cameraId === id);
		return z?.active ? 'Aktif' : 'Belum diatur';
	};
	const statusTone = (st: CameraStatus) => (st === 'online' ? 'good' : st === 'offline' ? 'bad' : 'muted');
	const statusLabel = (st: CameraStatus) => (st === 'online' ? 'Online' : st === 'offline' ? 'Offline' : 'Pemeliharaan');

	// --- formulir ---
	const BRANDS = ['Hikvision', 'Dahua', 'Axis', 'Hanwha', 'Uniview', 'Bosch', 'Lainnya (ONVIF)'];
	const RES = ['1280x720', '1920x1080', '2560x1440', '3840x2160'];
	const FPS = [10, 15, 20, 25, 30];
	let draft = $state<Camera | null>(null);
	let positioned = $state(false);
	let loadedFor = $state<string | null | undefined>(undefined);
	type Test = { state: 'idle' | 'testing' | 'ok' | 'fail'; msg: string; latency?: number; url?: string };
	let test = $state<Test>({ state: 'idle', msg: '' });
	let busy = $state(false);

	$effect(() => {
		if (!app.state || loadedFor === editId) return;
		loadedFor = editId;
		if (editing) {
			draft = structuredClone($state.snapshot(editing)) as Camera;
			positioned = true;
			test = { state: 'ok', msg: 'Kamera terdaftar', url: editing.streamUrl };
		} else {
			draft = {
				id: nextCameraId(s.cameras),
				label: '',
				location: '',
				status: 'online',
				mapX: 500,
				mapY: 200,
				streamUrl: 'rtsp://',
				brand: 'Hikvision',
				resolution: '1920x1080',
				fps: 25,
				registeredBy: app.roleDef.actor,
				registeredAt: s.now
			};
			positioned = false;
			test = { state: 'idle', msg: '' };
		}
	});

	const urlOk = $derived(!!draft && /^(rtsp|rtsps|http|https):\/\/[^\s/]+\S*$/i.test(draft.streamUrl.trim()) && draft.streamUrl.trim().length > 10);
	const testedCurrent = $derived(test.state === 'ok' && test.url === draft?.streamUrl.trim());
	const missing = $derived.by(() => {
		if (!draft) return [];
		const m: string[] = [];
		if (!draft.label.trim()) m.push('nama area');
		if (!draft.location.trim()) m.push('lokasi');
		if (!testedCurrent) m.push('uji koneksi berhasil');
		if (!positioned) m.push('posisi di denah');
		return m;
	});
	const labels = $derived([...new Set(s?.cameras.map((c) => c.label) ?? [])]);

	/** Simulasi uji koneksi: produksi memanggil Data Hub (RTSP DESCRIBE / ONVIF GetStreamUri) */
	async function testConnection() {
		if (!draft) return;
		const url = draft.streamUrl.trim();
		test = { state: 'testing', msg: 'Menghubungi kamera…' };
		await new Promise((r) => setTimeout(r, 900));
		if (!urlOk) {
			test = { state: 'fail', msg: 'Format URL tidak valid. Contoh: rtsp://user:pass@10.20.4.21:554/stream1' };
		} else if (/(invalid|gagal|0\.0\.0\.0)/i.test(url)) {
			test = { state: 'fail', msg: 'Tidak ada respons dari kamera (timeout 5 detik). Periksa IP, port, dan VPN ke jaringan CCTV.' };
		} else {
			test = { state: 'ok', url, latency: 120 + Math.round(Math.random() * 160), msg: `Terhubung · H.264 · ${draft.resolution} @ ${draft.fps} fps` };
		}
	}

	async function submit() {
		if (!draft || missing.length) return;
		busy = true;
		const cam = $state.snapshot(draft) as Camera;
		const ok = await app.act({ type: 'camera-save', by: app.roleDef.actor, camera: cam }, isNew ? `Kamera ${cam.id} terdaftar. Berikutnya: Supervisor menggambar zona larangan.` : `Perubahan ${cam.id} disimpan`);
		busy = false;
		if (ok && isNew) {
			loadedFor = undefined;
			go(`/admin/kamera/${cam.id.toUpperCase()}`);
		}
	}
	const camLog = $derived(app.state ? [...s.configLog].filter((e) => e.actorType === 'admin').reverse() : []);
	const previewCam = $derived<Camera | null>(draft ? { ...draft, status: testedCurrent ? (draft.status === 'pemeliharaan' ? 'pemeliharaan' : 'online') : 'offline' } : null);
</script>

<Guard screen="kamera">
	<PageHeader title="Pendaftaran Kamera CCTV" subtitle="Daftarkan CCTV yang sudah terpasang (bebas brand) ke Data Hub. Setelah terdaftar, Supervisor menggambar zona larangan dan ambang durasi.">
		<Pill tone="outline"><ShieldCheck class="size-3.5" />Akses: Admin Sistem</Pill>
		<a class="btn-primary" href={href('/admin/kamera')}><Plus class="size-4" />Daftarkan kamera</a>
	</PageHeader>

	<div class="grid gap-4 xl:grid-cols-[330px_1fr]">
		<!-- Daftar kamera -->
		<Panel title="Kamera terdaftar · {s.cameras.length}">
			<div class="mb-2 flex gap-2">
				<div class="relative flex-1">
					<Search class="pointer-events-none absolute top-2.5 left-3 size-4 text-ink-400" />
					<input class="field pl-9" placeholder="Cari ID, area, merek" bind:value={q} />
				</div>
				<select class="field w-auto" bind:value={statusFilter} aria-label="Filter status">
					<option value="semua">Semua</option><option value="online">Online</option><option value="offline">Offline</option><option value="pemeliharaan">Pemeliharaan</option>
				</select>
			</div>
			<ul class="space-y-1.5 overflow-y-auto xl:max-h-[calc(100dvh-260px)]">
				{#each list as c (c.id)}
					<li>
						<a href={href(`/admin/kamera/${c.id}`)} class="block rounded-lg border bg-white px-3 py-2 {editId === c.id ? 'border-ink-900 ring-1 ring-ink-900' : 'border-ink-200 hover:border-ink-400'}">
							<div class="flex items-center gap-2">
								<span class="font-semibold">{c.id} · {c.label}</span>
								<span class="ml-auto"><Pill size="xs" tone={statusTone(c.status)}>{statusLabel(c.status)}</Pill></span>
							</div>
							<div class="mt-0.5 flex text-xs text-ink-500">
								<span class="truncate">{c.brand} · {c.resolution.replace('x', '×')} · {c.fps} fps</span>
								<span class="ml-auto shrink-0 pl-2 {zoneState(c.id) === 'Aktif' ? '' : 'font-semibold text-amber-600'}">Zona {zoneState(c.id).toLowerCase()}</span>
							</div>
						</a>
					</li>
				{:else}
					<li class="py-6 text-center text-sm text-ink-500">Tidak ada kamera.</li>
				{/each}
			</ul>
		</Panel>

		<!-- Formulir -->
		{#if draft}
			<div class="flex flex-col gap-4">
				<div class="flex items-center gap-2">
					<h2 class="text-lg font-semibold">{isNew ? 'Kamera baru' : `Ubah kamera ${draft.id}`}</h2>
					{#if editing}<span class="text-xs text-ink-500">Didaftarkan {fmtDate(editing.registeredAt)} oleh {editing.registeredBy}</span>{/if}
				</div>

				<div class="grid gap-4 lg:grid-cols-[1fr_1.3fr]">
					<Panel title="Identitas" step={1}>
						<div class="space-y-3">
							<div class="grid grid-cols-[110px_1fr] gap-3">
								<div>
									<label class="label" for="cid">ID kamera</label>
									<input id="cid" class="field font-mono uppercase" bind:value={draft.id} readonly={!isNew} />
								</div>
								<div>
									<label class="label" for="clabel">Nama area</label>
									<input id="clabel" class="field" list="labels" bind:value={draft.label} placeholder="mis. Zona E / Pintu barat" />
									<datalist id="labels">{#each labels as l (l)}<option value={l}></option>{/each}</datalist>
								</div>
							</div>
							<div>
								<label class="label" for="cloc">Lokasi / deskripsi pemasangan</label>
								<input id="cloc" class="field" bind:value={draft.location} placeholder="mis. Tiang lampu depan pintu barat, menghadap timur" />
							</div>
							{#if !isNew}
								<div>
									<span class="label">Status operasional</span>
									<div class="flex gap-2">
										{#each [{ v: 'online', l: 'Aktif' }, { v: 'pemeliharaan', l: 'Pemeliharaan' }] as const as o (o.v)}
											<button class="flex-1 rounded-lg border px-3 py-1.5 text-sm {draft.status === o.v || (o.v === 'online' && draft.status === 'offline') ? 'border-ink-900 bg-ink-900 text-white' : 'border-ink-300 bg-white'}" onclick={() => (draft!.status = o.v)}>{o.l}</button>
										{/each}
									</div>
									{#if editing?.status === 'offline'}<p class="mt-1.5 text-xs text-bad">Sistem mendeteksi kamera ini offline (sinyal hilang). Status kembali online otomatis saat stream pulih.</p>{/if}
									{#if draft.status === 'pemeliharaan'}<p class="mt-1.5 text-xs text-ink-500">Selama pemeliharaan, kamera tidak dihitung sebagai area luput pantauan dan tidak mendeteksi pelanggaran.</p>{/if}
								</div>
							{/if}
						</div>
					</Panel>

					<Panel title="Stream CCTV (bebas brand)" step={2}>
						<div class="space-y-3">
							<div>
								<label class="label" for="curl">URL stream (RTSP / HLS / HTTP)</label>
								<input id="curl" class="field font-mono text-[13px]" bind:value={draft.streamUrl} placeholder="rtsp://user:pass@10.20.4.21:554/stream1" spellcheck="false" />
								<p class="mt-1 text-[11px] text-ink-500">Kredensial (user:pass) disimpan terpisah di vault Data Hub dan tidak pernah dikirim ke peramban. Yang tersimpan: <span class="font-mono">{maskStreamUrl(draft.streamUrl || 'rtsp://')}</span></p>
							</div>
							<div class="grid grid-cols-[1.2fr_1.2fr_0.8fr] gap-2">
								<div><label class="label" for="cbrand">Merek</label><select id="cbrand" class="field px-2" bind:value={draft.brand}>{#each BRANDS as b (b)}<option value={b}>{b}</option>{/each}</select></div>
								<div><label class="label" for="cres">Resolusi</label><select id="cres" class="field px-2" bind:value={draft.resolution}>{#each RES as r (r)}<option value={r}>{r.replace('x', '×')}</option>{/each}</select></div>
								<div><label class="label" for="cfps">FPS</label><select id="cfps" class="field px-2" bind:value={draft.fps}>{#each FPS as f (f)}<option value={f}>{f}</option>{/each}</select></div>
							</div>
							<div class="flex items-center gap-3">
								<button class="btn-outline shrink-0 whitespace-nowrap" onclick={testConnection} disabled={test.state === 'testing'}>
									{#if test.state === 'testing'}<Loader class="size-4 animate-spin" />{:else}<PlugZap class="size-4" />{/if}Uji koneksi
								</button>
								{#if test.state === 'ok' && testedCurrent}
									<span class="flex items-center gap-1.5 text-sm text-good"><CircleCheck class="size-4" />{test.msg}{test.latency ? ` · latensi ${test.latency} ms` : ''}</span>
								{:else if test.state === 'fail'}
									<span class="flex items-start gap-1.5 text-sm text-bad"><CircleX class="mt-0.5 size-4 shrink-0" />{test.msg}</span>
								{:else if test.state === 'ok'}
									<span class="text-xs text-amber-600">URL berubah — uji ulang koneksi.</span>
								{/if}
							</div>
						</div>
					</Panel>
				</div>

				<div class="grid gap-4 lg:grid-cols-[1fr_320px]">
					<Panel title="Posisi di denah" step={3}>
						{#snippet actions()}<span class="flex items-center gap-1 text-xs text-ink-500"><MapPin class="size-3.5" />{positioned && draft ? `x ${draft.mapX}, y ${draft.mapY}` : 'Klik denah untuk menandai posisi kamera'}</span>{/snippet}
						<SiteMap
							cameras={s.cameras.filter((c) => c.id !== draft?.id)}
							marker={positioned ? { x: draft.mapX, y: draft.mapY } : null}
							onpick={(x, y) => {
								draft!.mapX = x;
								draft!.mapY = y;
								positioned = true;
							}}
						/>
						<p class="mt-1 text-[11px] text-ink-500">Posisi dipakai untuk menyambung jejak pengendara antar-kamera. Pada pilot, posisi diambil dari survei lapangan dan dikalibrasi dengan minimal 4 titik acuan di tanah.</p>
					</Panel>

					<div class="flex flex-col gap-4">
						<Panel title="Pratinjau stream">
							<div class="aspect-video overflow-hidden rounded-lg bg-ink-900">
								{#if previewCam}<CameraFeed camera={previewCam} zone={null} now={s.now} showZone={false} />{/if}
							</div>
							<p class="mt-1.5 text-[11px] text-ink-500">{testedCurrent ? 'Gambar simulasi. Produk menampilkan stream asli dari Data Hub.' : 'Pratinjau tampil setelah uji koneksi berhasil.'}</p>
						</Panel>
						<div class="rounded-xl border border-ink-200 bg-panel p-4">
							{#if missing.length}<p class="mb-2 text-xs text-ink-600">Lengkapi: {missing.join(', ')}.</p>{/if}
							<button class="btn-primary w-full py-2.5" disabled={!!missing.length || busy} onclick={submit}>
								{#if busy}<Loader class="size-4 animate-spin" />{:else}<Save class="size-4" />{/if}{isNew ? 'Daftarkan kamera' : 'Simpan perubahan'}
							</button>
							{#if editing && zoneState(editing.id) !== 'Aktif'}
								<p class="mt-3 flex items-start gap-1.5 text-xs text-amber-700"><ArrowRight class="mt-0.5 size-3.5 shrink-0" />Langkah berikutnya: Supervisor Command Center menggambar zona larangan untuk {editing.id} di menu <b>Zona & ambang</b>. Sebelum itu kamera hanya memantau, belum mendeteksi pelanggaran.</p>
							{/if}
						</div>
					</div>
				</div>

				<Panel title="Riwayat perubahan kamera">
					<ul class="max-h-56 space-y-2.5 overflow-y-auto text-[13px]">
						{#each camLog as e, i (i)}
							<li class="border-l-2 border-amber-500 pl-2.5">
								<div class="tabular text-xs text-ink-500">{fmtDate(e.at)} {fmtTime(e.at)} · <b class="text-amber-600">{e.actor}</b></div>
								<div>{e.text}</div>
							</li>
						{:else}
							<li class="text-ink-500">Belum ada perubahan sejak kamera awal didaftarkan.</li>
						{/each}
					</ul>
				</Panel>
			</div>
		{/if}
	</div>
</Guard>
