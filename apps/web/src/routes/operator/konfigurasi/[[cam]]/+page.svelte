<script lang="ts">
	import { page } from '$app/state';
	import { app, href } from '$lib/app.svelte';
	import { fmtDate, fmtTime, type Zone } from '$shared';
	import CameraFeed from '$sharedui/CameraFeed.svelte';
	import Guard from '$lib/components/ui/Guard.svelte';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Panel from '$lib/components/ui/Panel.svelte';
	import Pill from '$lib/components/ui/Pill.svelte';
	import { Plus, Trash2, SquareDashed, Save, Undo2, X } from '@lucide/svelte';

	const s = $derived(app.state!);
	const camId = $derived(page.params.cam ?? 'K01');
	const camera = $derived(app.state?.cameras.find((c) => c.id === camId));
	const savedZone = $derived(app.state?.zones.find((z) => z.cameraId === camId) ?? null);

	let draft = $state<Zone | null>(null);
	let loadedFor = $state('');
	let exemptInput = $state('');
	$effect(() => {
		// muat ulang draf saat kamera berganti (bukan setiap snapshot)
		if (app.state && loadedFor !== camId) {
			draft = savedZone ? structuredClone($state.snapshot(savedZone)) : null;
			loadedFor = camId;
		}
	});
	const dirty = $derived(JSON.stringify(draft) !== JSON.stringify(savedZone));

	let hi = $state(85);
	let med = $state(60);
	let thLoaded = false;
	$effect(() => {
		if (app.state && !thLoaded) {
			hi = Math.round(app.state.thresholds.high * 100);
			med = Math.round(app.state.thresholds.medium * 100);
			thLoaded = true;
		}
	});

	// --- editor polygon ---
	let box: HTMLDivElement | undefined = $state();
	let drag = $state<number | null>(null);
	function toNorm(e: PointerEvent): [number, number] {
		const r = box!.getBoundingClientRect();
		const clamp = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 1000) / 1000;
		return [clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height)];
	}
	function onMove(e: PointerEvent) {
		if (drag === null || !draft) return;
		draft.polygon[drag] = toNorm(e);
	}
	function addPoint() {
		if (!draft) return;
		const p = draft.polygon;
		let best = 0, bestLen = -1;
		for (let i = 0; i < p.length; i++) {
			const a = p[i], b = p[(i + 1) % p.length];
			const len = Math.hypot(a[0] - b[0], a[1] - b[1]);
			if (len > bestLen) { bestLen = len; best = i; }
		}
		const a = p[best], b = p[(best + 1) % p.length];
		p.splice(best + 1, 0, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
	}
	function removePoint(i: number) {
		if (draft && draft.polygon.length > 3) draft.polygon.splice(i, 1);
	}
	function newZone() {
		if (!camera) return;
		draft = {
			id: savedZone?.id ?? `Z-${camera.id}`,
			cameraId: camera.id,
			name: draft?.name ?? `Zona ${camera.label}`,
			polygon: [[0.15, 0.55], [0.7, 0.55], [0.7, 0.78], [0.15, 0.78]],
			thresholdMin: draft?.thresholdMin ?? 5,
			activeFrom: '06:00',
			activeTo: '22:00',
			exemptPlates: draft?.exemptPlates ?? [],
			active: true
		};
	}
	let armDelete = $state(false);
	async function deleteZone() {
		if (!savedZone) { draft = null; return; }
		if (!armDelete) {
			armDelete = true;
			app.toast('info', `Klik “Hapus zona” sekali lagi untuk menghapus ${savedZone.name} (${camId}). Kamera berhenti mendeteksi parkir liar.`);
			setTimeout(() => (armDelete = false), 4000);
			return;
		}
		armDelete = false;
		if (await app.act({ type: 'zone-delete', by: app.roleDef.actor, zoneId: savedZone.id }, 'Zona dihapus')) draft = null;
	}
	async function save() {
		if (!draft) return;
		await app.act({ type: 'zone-save', by: app.roleDef.actor, zone: $state.snapshot(draft) as Zone }, `${draft.name} (${camId}) disimpan dan langsung berlaku`);
	}
	function addExempt() {
		const p = exemptInput.trim().toUpperCase();
		if (draft && p && !draft.exemptPlates.includes(p)) draft.exemptPlates.push(p);
		exemptInput = '';
	}
	async function saveThresholds() {
		await app.act({ type: 'thresholds-save', by: app.roleDef.actor, thresholds: { high: hi / 100, medium: med / 100 } }, 'Ambang confidence diperbarui');
	}
	const camStatus = (id: string) => {
		const c = s.cameras.find((x) => x.id === id)!;
		const z = s.zones.find((x) => x.cameraId === id);
		return c.status === 'offline' ? 'Offline' : c.status === 'pemeliharaan' ? 'Pemeliharaan' : z?.active ? 'Aktif' : 'Belum';
	};
</script>

<Guard screen="konfigurasi">
	<PageHeader title="Konfigurasi Zona & Ambang" subtitle="Zona larangan dan ambang durasi diatur per kamera, sehingga kendaraan yang berhenti sesaat tidak dihitung.">
		<Pill tone="outline">Akses: Supervisor Command Center</Pill>
	</PageHeader>

	<div class="grid gap-4 xl:grid-cols-[200px_1fr_320px]">
		<Panel title="Kamera" bodyClass="space-y-1.5">
			{#each s.cameras as c (c.id)}
				{@const st = camStatus(c.id)}
				<a href={href(`/operator/konfigurasi/${c.id}`)} class="flex items-center rounded-lg border bg-white px-3 py-2 text-sm {c.id === camId ? 'border-ink-900 ring-1 ring-ink-900' : 'border-ink-200 hover:border-ink-400'}">
					<span class="font-semibold">{c.id}</span>
					<span class="ml-auto"><Pill size="xs" tone={st === 'Aktif' ? 'ink' : st === 'Belum' ? 'amber' : 'muted'}>{st}</Pill></span>
				</a>
			{/each}
		</Panel>

		<div class="flex flex-col gap-4">
			<Panel title="Gambar zona · {camId}" step={1}>
				{#snippet actions()}
					{#if dirty}<Pill tone="amber" size="xs">Belum disimpan</Pill>{/if}
				{/snippet}
				{#if camera}
					<div bind:this={box} class="relative aspect-video touch-none overflow-hidden rounded-lg bg-ink-900 select-none" onpointermove={onMove} onpointerup={() => (drag = null)} onpointerleave={() => (drag = null)} role="application" aria-label="Editor zona">
						<CameraFeed {camera} zone={null} now={s.now} showZone={false} />
						{#if draft}
							<svg viewBox="0 0 320 180" class="absolute inset-0 h-full w-full">
								<polygon points={draft.polygon.map(([x, y]) => `${x * 320},${y * 180}`).join(' ')} fill="#e8a33d" fill-opacity="0.28" stroke="#e8a33d" stroke-width="1.6" />
								<text x={(draft.polygon.reduce((a, p) => a + p[0], 0) / draft.polygon.length) * 320} y={(draft.polygon.reduce((a, p) => a + p[1], 0) / draft.polygon.length) * 180 + 3} text-anchor="middle" font-size="10" font-weight="700" fill="#0b1428">{draft.name}</text>
								{#each draft.polygon as [x, y], i (i)}
									<rect
										x={x * 320 - 4.5} y={y * 180 - 4.5} width="9" height="9" fill="#fff" stroke="#13213c" stroke-width="1.4"
										class="cursor-move" role="button" tabindex="-1" aria-label="Titik {i + 1}"
										onpointerdown={(e) => { drag = i; (e.currentTarget as Element).setPointerCapture?.(e.pointerId); }}
										ondblclick={() => removePoint(i)}
									/>
								{/each}
							</svg>
						{:else}
							<div class="absolute inset-0 grid place-items-center bg-ink-950/40 text-sm text-white">Belum ada zona. Klik “Zona baru”.</div>
						{/if}
					</div>
					<div class="mt-2.5 flex flex-wrap gap-2">
						<button class="btn-ghost bg-ink-200/60 py-1.5 text-xs" onclick={addPoint} disabled={!draft}><Plus class="size-3.5" />Titik</button>
						<button class="btn-ghost bg-ink-200/60 py-1.5 text-xs" onclick={deleteZone} disabled={!draft}><Trash2 class="size-3.5" />Hapus zona</button>
						<button class="btn-ghost bg-ink-200/60 py-1.5 text-xs" onclick={newZone}><SquareDashed class="size-3.5" />Zona baru</button>
						<span class="ml-auto self-center text-[11px] text-ink-500">Seret titik untuk mengubah batas · klik ganda titik untuk menghapus</span>
					</div>
				{/if}
			</Panel>

			<Panel title="Ambang confidence (berlaku semua kamera)" step={3}>
				<div class="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
					<div>
						<label class="label" for="hi">Tinggi (otomatis ke petugas) ≥</label>
						<div class="flex items-center gap-2"><input id="hi" type="number" min="50" max="99" class="field tabular" bind:value={hi} /><span class="text-sm">%</span></div>
					</div>
					<div>
						<label class="label" for="med">Menengah (validasi operator) ≥</label>
						<div class="flex items-center gap-2"><input id="med" type="number" min="1" max="98" class="field tabular" bind:value={med} /><span class="text-sm">%</span></div>
					</div>
					<button class="btn-primary" onclick={saveThresholds} disabled={hi <= med}>Simpan ambang</button>
				</div>
				<div class="mt-3 flex h-2.5 overflow-hidden rounded-full text-[0px]">
					<div class="bg-ink-300" style="width:{med}%"></div>
					<div class="bg-amber-500" style="width:{Math.max(0, hi - med)}%"></div>
					<div class="bg-ink-900" style="width:{100 - hi}%"></div>
				</div>
				<div class="mt-1.5 flex text-[11px] text-ink-600"><span style="width:{med}%">Rendah: dicatat</span><span style="width:{Math.max(0, hi - med)}%">Menengah: operator</span><span>Tinggi: petugas</span></div>
			</Panel>
		</div>

		<div class="flex flex-col gap-4">
			<Panel title="Aturan zona" step={2}>
				{#if draft}
					<div class="space-y-3">
						<div><label class="label" for="zn">Nama zona</label><input id="zn" class="field" bind:value={draft.name} /></div>
						<div>
							<label class="label" for="th">Ambang durasi</label>
							<div class="flex items-center gap-2"><input id="th" type="number" min="1" max="60" class="field tabular" bind:value={draft.thresholdMin} /><span class="text-sm whitespace-nowrap">menit</span></div>
						</div>
						<div>
							<span class="label">Jam berlaku</span>
							<div class="flex items-center gap-2">
								<input type="time" class="field" bind:value={draft.activeFrom} aria-label="Mulai" /><span>–</span><input type="time" class="field" bind:value={draft.activeTo} aria-label="Selesai" />
							</div>
						</div>
						<div>
							<label class="label" for="ex">Plat dikecualikan (kendaraan dinas)</label>
							<div class="mb-2 flex flex-wrap gap-1.5">
								{#each draft.exemptPlates as p, i (p)}
									<span class="plate inline-flex items-center gap-1 rounded-full bg-ink-200 px-2 py-0.5 text-xs">{p}<button aria-label="Hapus {p}" onclick={() => draft!.exemptPlates.splice(i, 1)}><X class="size-3" /></button></span>
								{/each}
							</div>
							<div class="flex gap-2">
								<input id="ex" class="field plate uppercase" placeholder="AB 1234 XX" bind:value={exemptInput} onkeydown={(e) => e.key === 'Enter' && addExempt()} />
								<button class="btn-ghost bg-ink-200/60" onclick={addExempt}>Tambah</button>
							</div>
						</div>
						<label class="flex items-center gap-2 text-sm"><input type="checkbox" class="accent-ink-900" bind:checked={draft.active} />Deteksi aktif di zona ini</label>
					</div>
					<div class="mt-5 flex gap-2">
						<button class="btn-ghost" disabled={!dirty} onclick={() => (draft = savedZone ? structuredClone($state.snapshot(savedZone)) : null)}><Undo2 class="size-4" />Batal</button>
						<button class="btn-primary flex-1" disabled={!dirty} onclick={save}><Save class="size-4" />Simpan</button>
					</div>
				{:else}
					<p class="text-sm text-ink-500">Gambar zona terlebih dahulu.</p>
				{/if}
			</Panel>

			<Panel title="Riwayat perubahan konfigurasi">
				<ul class="max-h-64 space-y-2.5 overflow-y-auto text-[13px]">
					{#each [...s.configLog].reverse() as e, i (i)}
						<li class="border-l-2 border-ink-300 pl-2.5">
							<div class="tabular text-xs text-ink-500">{fmtDate(e.at)} {fmtTime(e.at)} · <span class="font-semibold text-amber-600">{e.actor}</span></div>
							<div>{e.text}</div>
						</li>
					{/each}
				</ul>
			</Panel>
		</div>
	</div>
</Guard>
