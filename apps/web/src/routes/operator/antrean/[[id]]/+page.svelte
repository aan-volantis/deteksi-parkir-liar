<script lang="ts">
	import { page } from '$app/state';
	import { app, href, go } from '$lib/app.svelte';
	import {
		caseDurationMin, fmtTime, plateLabel, repeatCount, todayCases, STATUS_LABEL,
		type CaseStatus, type ViolationCase
	} from '$shared';
	import CameraFeed from '$sharedui/CameraFeed.svelte';
	import Guard from '$lib/components/ui/Guard.svelte';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Pill from '$lib/components/ui/Pill.svelte';
	import StatusPill from '$lib/components/ui/StatusPill.svelte';
	import LevelPill from '$lib/components/ui/LevelPill.svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import { Check, X, Footprints, History, FileClock, UserRound, Keyboard } from '@lucide/svelte';

	type Tab = CaseStatus | 'semua';
	let tab = $state<Tab>('validasi');
	let camFilter = $state('semua');
	let rejectOpen = $state(false);
	let reason = $state('');
	const REASONS = ['Kendaraan dinas', 'Bongkar muat sesuai izin', 'Salah deteksi (bayangan/objek)', 'Kendaraan darurat', 'Plat tidak sesuai'];

	const s = $derived(app.state!);
	const today = $derived(app.state ? todayCases(app.state).sort((a, b) => b.detectedAt.localeCompare(a.detectedAt)) : []);
	const count = (st: CaseStatus) => today.filter((c) => c.status === st).length;
	const list = $derived(today.filter((c) => (tab === 'semua' || c.status === tab) && (camFilter === 'semua' || c.cameraId === camFilter)));
	const id = $derived(page.params.id);
	const current = $derived<ViolationCase | undefined>(
		(id && app.state?.cases.find((c) => c.id === id)) || list[0]
	);
	const cam = $derived(current ? s.cameras.find((c) => c.id === current.cameraId)! : null);
	const zone = $derived(current ? (s.zones.find((z) => z.id === current.zoneId) ?? null) : null);
	const dur = $derived(current ? caseDurationMin(current, s.now) : 0);
	const officer = $derived(current?.officerId ? s.officers.find((o) => o.id === current.officerId) : null);
	const rep = $derived(current ? repeatCount(s, current.plate) : 0);
	const addMin = (iso: string, m: number) => new Date(new Date(iso).getTime() + m * 60000).toISOString();

	function select(c: ViolationCase) {
		go(`/operator/antrean/${c.id}`);
	}
	async function validate() {
		if (!current) return;
		const next = list.find((c) => c.id !== current.id && c.status === 'validasi');
		if (await app.act({ type: 'validate', id: current.id, by: app.roleDef.actor }, `#${current.id} divalidasi dan dikirim ke petugas`) && next) select(next);
	}
	async function reject() {
		if (!current || !reason.trim()) return;
		const next = list.find((c) => c.id !== current.id && c.status === 'validasi');
		if (await app.act({ type: 'reject', id: current.id, by: app.roleDef.actor, reason: reason.trim() }, `#${current.id} ditolak`)) {
			rejectOpen = false;
			reason = '';
			if (next) select(next);
		}
	}
	function onKey(e: KeyboardEvent) {
		if (rejectOpen || (e.target as HTMLElement)?.closest('input,select,textarea')) return;
		const i = list.findIndex((c) => c.id === current?.id);
		if (e.key === 'j' && list[i + 1]) select(list[i + 1]);
		if (e.key === 'k' && list[i - 1]) select(list[i - 1]);
		if (e.key === 'v' && current?.status === 'validasi') validate();
		if (e.key === 't' && current?.status === 'validasi') rejectOpen = true;
	}
	const tabs: { v: Tab; l: string }[] = [
		{ v: 'validasi', l: 'Validasi' }, { v: 'dikirim', l: 'Dikirim' }, { v: 'eskalasi', l: 'Eskalasi' },
		{ v: 'ditolak', l: 'Ditolak' }, { v: 'dicatat', l: 'Dicatat' }, { v: 'semua', l: 'Semua' }
	];
</script>

<svelte:window onkeydown={onKey} />

<Guard screen="antrean">
	<PageHeader title="Command Center · Antrean & Detail Pelanggaran" subtitle="Confidence tinggi langsung ke petugas. Confidence menengah divalidasi operator sebelum dikirim.">
		<select class="field w-auto py-1.5" bind:value={camFilter} aria-label="Filter kamera">
			<option value="semua">Semua kamera</option>
			{#each s.cameras as c (c.id)}<option value={c.id}>{c.id} · {c.label}</option>{/each}
		</select>
		<Pill tone="outline">Hari ini</Pill>
	</PageHeader>

	<div class="grid gap-4 xl:grid-cols-[340px_1fr_320px]">
		<!-- Antrean -->
		<section class="flex flex-col rounded-xl border border-ink-200 bg-panel xl:h-[calc(100dvh-150px)]">
			<div class="px-4 pt-3.5">
				<h2 class="text-[15px] font-semibold">Antrean pelanggaran</h2>
				<div class="mt-2 flex flex-wrap gap-1.5">
					{#each tabs as t (t.v)}
						{@const n = t.v === 'semua' ? today.length : count(t.v)}
						<button
							class="rounded-full px-2.5 py-1 text-xs font-medium transition {tab === t.v
								? t.v === 'validasi' ? 'bg-amber-500 text-ink-950' : 'bg-ink-900 text-white'
								: 'bg-ink-200/70 text-ink-700 hover:bg-ink-200'}"
							onclick={() => (tab = t.v)}>{t.l} <span class="tabular">{n}</span></button
						>
					{/each}
				</div>
			</div>
			<ul class="mt-3 flex-1 space-y-2 overflow-y-auto px-3 pb-3">
				{#each list as c (c.id)}
					{@const r = repeatCount(s, c.plate)}
					<li>
						<button
							onclick={() => select(c)}
							class="w-full rounded-lg border bg-white px-3 py-2.5 text-left transition {current?.id === c.id ? 'border-ink-900 ring-1 ring-ink-900' : 'border-ink-200 hover:border-ink-400'}"
						>
							<div class="flex items-center gap-2">
								<span class="font-semibold">{c.cameraId} · {fmtTime(c.detectedAt)}</span>
								<span class="ml-auto"><StatusPill {c} size="xs" /></span>
							</div>
							<div class="mt-0.5 text-[13px] text-ink-600">
								<span class="plate text-ink-800">{plateLabel(c.plate)}</span> · {caseDurationMin(c, s.now)} mnt{#if r >= 2} · <span class="font-semibold text-amber-600">berulang {r}×</span>{/if}
							</div>
						</button>
					</li>
				{:else}
					<li class="py-10 text-center text-sm text-ink-500">Tidak ada kasus {tab === 'semua' ? '' : STATUS_LABEL[tab as CaseStatus].toLowerCase()} hari ini.</li>
				{/each}
			</ul>
			<div class="flex items-center gap-1.5 border-t border-ink-200 px-4 py-2 text-[11px] text-ink-500">
				<Keyboard class="size-3.5" /> J/K pindah kasus · V validasi · T tolak
			</div>
		</section>

		{#if current && cam}
			<!-- Bukti -->
			<section class="rounded-xl border border-ink-200 bg-panel p-4">
				<div class="mb-2 flex items-center gap-2">
					<h2 class="text-[15px] font-semibold">Bukti · {cam.id} · {zone?.name ?? cam.label}</h2>
					<span class="ml-auto text-xs text-ink-500">Kasus #{current.id}</span>
				</div>
				<div class="aspect-video overflow-hidden rounded-lg bg-ink-900">
					<CameraFeed camera={cam} {zone} cases={[current]} now={s.now} highlightId={current.id} />
				</div>
				<div class="mt-3 grid grid-cols-3 gap-3">
					{#each [
						{ t: current.detectedAt, l: 'masuk' },
						{ t: addMin(current.detectedAt, current.thresholdMin), l: 'ambang' },
						{ t: current.closedAt && current.status !== 'eskalasi' ? current.closedAt : s.now, l: current.closedAt && current.status !== 'eskalasi' ? 'selesai' : 'kini' }
					] as k (k.l)}
						<figure>
							<div class="aspect-video overflow-hidden rounded-md bg-ink-900 opacity-90">
								<CameraFeed camera={cam} {zone} cases={k.l === 'masuk' ? [] : [current]} tracked={k.l === 'masuk' ? [{ id: 'x', cameraId: cam.id, plate: current.plate, vehicleType: current.vehicleType, vehicleColor: current.vehicleColor, elapsedSec: 5, leaveAtSec: null, bbox: current.bbox }] : []} now={k.t} compact />
							</div>
							<figcaption class="tabular mt-1 text-center text-xs text-ink-600">{fmtTime(k.t)} · {k.l}</figcaption>
						</figure>
					{/each}
				</div>
				<div class="mt-4">
					<div class="relative h-2.5 rounded-full bg-ink-200">
						<div class="absolute inset-y-0 left-0 rounded-full bg-amber-500" style="width:100%; clip-path: inset(0 0 0 {Math.min(100, (current.thresholdMin / Math.max(dur, 1)) * 100)}%)"></div>
						<div class="absolute -top-1 h-4.5 w-0.5 bg-ink-900" style="left:{Math.min(100, (current.thresholdMin / Math.max(dur, 1)) * 100)}%"></div>
					</div>
					<div class="tabular mt-1.5 flex text-xs text-ink-600">
						<span>0 mnt</span>
						<span class="mx-auto">ambang {current.thresholdMin} mnt</span>
						<span class="font-semibold text-ink-900">{dur} mnt</span>
					</div>
				</div>
			</section>

			<!-- Detail & keputusan -->
			<section class="flex flex-col rounded-xl border border-ink-200 bg-panel p-4">
				<h2 class="mb-3 text-[15px] font-semibold">Detail & keputusan</h2>
				<dl class="space-y-3 text-sm">
					<div>
						<dt class="text-ink-500">Plat nomor</dt>
						<dd class="plate text-lg">{plateLabel(current.plate)}</dd>
						<dd class="text-xs text-ink-500">{current.vehicleType === 'motor' ? 'Sepeda motor' : 'Mobil'} · {current.vehicleColor}</dd>
					</div>
					<div>
						<dt class="text-ink-500">Riwayat plat</dt>
						<dd class="flex items-center gap-2">
							{#if current.plate}
								<Pill tone={rep >= 2 ? 'amber' : 'muted'}>{rep}× / 30 hari</Pill>
								<a class="ml-auto inline-flex items-center gap-1 text-[13px] text-ink-700 underline" href={href(`/riwayat-plat/${encodeURIComponent(current.plate)}`)}><History class="size-3.5" />Lihat</a>
							{:else}<span class="text-ink-500">Tidak tersedia (plat tidak terbaca)</span>{/if}
						</dd>
					</div>
					<div>
						<dt class="text-ink-500">Durasi · ambang</dt>
						<dd class="tabular font-semibold">{dur} mnt · {current.thresholdMin} mnt</dd>
					</div>
					<div>
						<dt class="text-ink-500">Confidence</dt>
						<dd><LevelPill level={current.level} confidence={current.confidence} /></dd>
					</div>
					<div>
						<dt class="text-ink-500">Arah pengendara</dt>
						<dd class="flex items-center gap-2 font-semibold">
							{#if current.destination && current.trail.length}
								→ {current.destination}, {fmtTime(current.trail[current.trail.length - 1].at)}
								<a class="ml-auto inline-flex items-center gap-1 text-[13px] font-normal text-ink-700 underline" href={href(`/pergerakan/${current.id}`)}><Footprints class="size-3.5" />Jejak</a>
							{:else}<span class="font-normal text-ink-500">Belum terlacak</span>{/if}
						</dd>
					</div>
					{#if officer}
						<div>
							<dt class="text-ink-500">Petugas</dt>
							<dd class="flex items-center gap-1.5"><UserRound class="size-3.5" />{officer.code} · {officer.name}{current.acknowledgedAt ? ' · sudah membuka' : ''}</dd>
						</div>
					{/if}
				</dl>

				<div class="mt-auto pt-5">
					{#if current.status === 'validasi'}
						<button class="btn-primary w-full py-2.5" onclick={validate}><Check class="size-4" />Validasi & kirim</button>
						<button class="btn-outline mt-2 w-full py-2.5" onclick={() => (rejectOpen = true)}><X class="size-4" />Tolak + alasan</button>
					{:else}
						<div class="rounded-lg bg-ink-100 p-3 text-[13px]">
							<div class="mb-1 flex items-center gap-2"><StatusPill c={current} /></div>
							{#if current.status === 'ditolak'}Ditolak: {current.rejectReason}
							{:else if current.status === 'dicatat'}Confidence rendah — dicatat untuk evaluasi model, tidak diteruskan ke petugas.
							{:else if current.status === 'eskalasi'}Dieskalasi ke Pimpinan Security: {current.escalation?.reason} ({current.escalation?.status})
							{:else if current.status === 'dikirim'}Terverifikasi, menunggu tindakan petugas di lapangan.
							{:else}Ditutup: {current.outcome}{current.note ? ` — ${current.note}` : ''}{/if}
						</div>
						<a class="btn-ghost mt-2 w-full" href={href(`/audit/${current.id}`)}><FileClock class="size-4" />Lihat jejak audit</a>
					{/if}
				</div>
			</section>
		{:else}
			<div class="grid place-items-center rounded-xl border border-dashed border-ink-300 p-10 text-sm text-ink-500 xl:col-span-2">Pilih kasus dari antrean.</div>
		{/if}
	</div>

	<Modal bind:open={rejectOpen} title="Tolak kasus #{current?.id}">
		<p class="mb-3 text-sm text-ink-600">Alasan wajib diisi dan tercatat di audit trail. Kasus yang ditolak tidak dihitung dalam estimasi PAD.</p>
		<div class="mb-3 flex flex-wrap gap-1.5">
			{#each REASONS as r (r)}
				<button class="rounded-full border px-2.5 py-1 text-xs {reason === r ? 'border-ink-900 bg-ink-900 text-white' : 'border-ink-300 hover:border-ink-500'}" onclick={() => (reason = r)}>{r}</button>
			{/each}
		</div>
		<label class="label" for="reason">Alasan</label>
		<textarea id="reason" class="field" rows="2" bind:value={reason} placeholder="Tulis alasan penolakan…"></textarea>
		{#snippet footer()}
			<button class="btn-ghost" onclick={() => (rejectOpen = false)}>Batal</button>
			<button class="btn-primary" disabled={!reason.trim()} onclick={reject}>Tolak kasus</button>
		{/snippet}
	</Modal>
</Guard>
