<script lang="ts">
	import { app, href, go } from '$lib/app.svelte';
	import { cameraSummary, caseDurationMin, fmtMMSS, plateLabel } from '$shared';
	import CameraFeed from '$sharedui/CameraFeed.svelte';
	import Guard from '$lib/components/ui/Guard.svelte';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Pill from '$lib/components/ui/Pill.svelte';
	import StatusPill from '$lib/components/ui/StatusPill.svelte';
	import { ListChecks, Maximize2, ArrowRight, Video, VideoOff, Wrench, ChevronLeft, ChevronRight } from '@lucide/svelte';

	type Layout = '4x3' | '3x3' | '2x2';
	let layout = $state<Layout>('4x3');
	let zoneFilter = $state('semua');
	let statusFilter = $state('semua');
	let selected = $state<string>('K01');

	const s = $derived(app.state!);
	const summary = $derived(app.state ? cameraSummary(app.state) : []);
	const statusOf = (x: (typeof summary)[number]) =>
		x.camera.status === 'offline' ? 'offline' : x.camera.status === 'pemeliharaan' ? 'pemeliharaan' : !x.zone?.active ? 'belum' : x.violations.length ? 'pelanggaran' : x.validations.length ? 'validasi' : 'normal';
	const filtered = $derived(
		summary.filter((x) => (zoneFilter === 'semua' || x.camera.label === zoneFilter) && (statusFilter === 'semua' || statusOf(x) === statusFilter))
	);
	let pageIdx = $state(0);
	const perPage = $derived(layout === '4x3' ? 12 : layout === '3x3' ? 9 : 4);
	const pages = $derived(Math.max(1, Math.ceil(filtered.length / perPage)));
	$effect(() => {
		if (pageIdx > pages - 1) pageIdx = pages - 1;
	});
	const visible = $derived(filtered.slice(pageIdx * perPage, pageIdx * perPage + perPage));
	const cols = $derived(layout === '4x3' ? 'grid-cols-2 md:grid-cols-4' : layout === '3x3' ? 'grid-cols-2 md:grid-cols-3' : 'grid-cols-2');
	const sel = $derived(summary.find((x) => x.camera.id === selected));
	const queue = $derived(app.state ? app.state.cases.filter((c) => c.status === 'validasi').length : 0);
	const zones = $derived([...new Set(summary.map((x) => x.camera.label))]);
	const online = $derived(summary.filter((x) => x.camera.status === 'online').length);
	const activeViol = $derived(summary.reduce((n, x) => n + x.violations.length, 0));
	const watching = $derived(summary.reduce((n, x) => n + x.tracked.length, 0));
</script>

<Guard screen="video-wall">
	<PageHeader title="Video Wall · Seluruh CCTV" subtitle="Kamera dengan pelanggaran aktif ditandai. Kendaraan yang berhenti sesaat tidak dihitung.">
		<select class="field w-auto py-1.5" bind:value={layout} aria-label="Tata letak">
			<option value="4x3">Tata letak 4×3</option><option value="3x3">Tata letak 3×3</option><option value="2x2">Tata letak 2×2</option>
		</select>
		<select class="field w-auto py-1.5" bind:value={zoneFilter} aria-label="Filter zona">
			<option value="semua">Semua zona</option>
			{#each zones as z (z)}<option value={z}>{z}</option>{/each}
		</select>
		<select class="field w-auto py-1.5" bind:value={statusFilter} aria-label="Filter status">
			<option value="semua">Semua status</option><option value="pelanggaran">Ada pelanggaran</option><option value="validasi">Perlu validasi</option>
			<option value="normal">Normal</option><option value="offline">Offline</option><option value="pemeliharaan">Pemeliharaan</option><option value="belum">Belum dikonfigurasi</option>
		</select>
		<a class="btn-primary" href={href('/operator/antrean')}><ListChecks class="size-4" />Antrean ({queue})</a>
	</PageHeader>

	<div class="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
		{#each [
			{ l: 'Kamera online', v: `${online}/${summary.length}` },
			{ l: 'Pelanggaran aktif di lapangan', v: activeViol },
			{ l: 'Menunggu validasi operator', v: queue },
			{ l: 'Kendaraan berhenti dipantau', v: watching }
		] as k (k.l)}
			<div class="rounded-xl border border-ink-200 bg-panel px-4 py-2.5">
				<div class="text-xs text-ink-600">{k.l}</div>
				<div class="font-display tabular text-xl font-semibold">{k.v}</div>
			</div>
		{/each}
	</div>

	<div class="grid gap-4 xl:grid-cols-[1fr_360px]">
		<div class="grid content-start gap-3 {cols}">
			{#each visible as x (x.camera.id)}
				{@const st = statusOf(x)}
				<button
					class="group relative aspect-video overflow-hidden rounded-lg text-left ring-offset-2 ring-offset-paper transition {st === 'pelanggaran' || st === 'validasi'
						? 'ring-[3px] ring-amber-500'
						: 'ring-1 ring-ink-300'} {selected === x.camera.id ? 'outline-3 outline-offset-4 outline-ink-900' : ''}"
					onclick={() => (selected = x.camera.id)}
					ondblclick={() => x.violations[0] || x.validations[0] ? go(`/operator/antrean/${(x.validations[0] ?? x.violations[0]).id}`) : null}
				>
					<CameraFeed camera={x.camera} zone={x.zone} cases={[...x.violations, ...x.validations]} tracked={x.tracked} now={s.now} compact />
					<div class="absolute inset-x-0 top-0 bg-gradient-to-b from-ink-950/70 to-transparent px-2.5 pt-1.5 pb-4 text-[12.5px] font-semibold text-white">
						{x.camera.id} · {x.camera.label}
					</div>
					<div class="absolute bottom-2 left-2 flex gap-1">
						{#if st === 'offline'}<Pill tone="dark" size="xs"><VideoOff class="size-3" />Offline</Pill>
						{:else if st === 'pemeliharaan'}<Pill tone="dark" size="xs"><Wrench class="size-3" />Pemeliharaan</Pill>
						{:else if st === 'belum'}<Pill tone="muted" size="xs">Zona belum diatur</Pill>
						{:else}
							{#if x.violations.length}<Pill tone="amber" size="xs">{x.violations.length} pelanggaran</Pill>{/if}
							{#if x.validations.length}<Pill tone="amber" size="xs">{x.validations.length} validasi</Pill>{/if}
							{#if st === 'normal'}<Pill tone="muted" size="xs">Normal</Pill>{/if}
						{/if}
					</div>
				</button>
			{/each}
			{#if !visible.length}<div class="col-span-full py-16 text-center text-sm text-ink-500">Tidak ada kamera sesuai filter.</div>{/if}
			{#if pages > 1}
				<div class="col-span-full flex items-center justify-center gap-3 text-sm">
					<button class="btn-ghost py-1.5" disabled={pageIdx === 0} onclick={() => pageIdx--} aria-label="Halaman sebelumnya"><ChevronLeft class="size-4" /></button>
					<span class="tabular text-ink-600">Halaman {pageIdx + 1} dari {pages} · {filtered.length} kamera</span>
					<button class="btn-ghost py-1.5" disabled={pageIdx >= pages - 1} onclick={() => pageIdx++} aria-label="Halaman berikutnya"><ChevronRight class="size-4" /></button>
				</div>
			{/if}
		</div>

		{#if sel}
			<aside class="flex flex-col gap-3">
				<div class="overflow-hidden rounded-xl border border-ink-200 bg-panel">
					<div class="aspect-video bg-ink-900">
						<CameraFeed camera={sel.camera} zone={sel.zone} cases={[...sel.violations, ...sel.validations]} tracked={sel.tracked} now={s.now} />
					</div>
					<div class="flex items-center gap-2 px-4 py-3">
						<Video class="size-4 text-ink-500" />
						<div class="text-sm">
							<div class="font-semibold">{sel.camera.id} · {sel.camera.label}</div>
							<div class="text-xs text-ink-500">{sel.camera.location}</div>
						</div>
						{#if sel.zone}<Pill tone="outline" class="ml-auto">ambang {sel.zone.thresholdMin} mnt</Pill>{/if}
					</div>
				</div>
				<div class="rounded-xl border border-ink-200 bg-panel p-4">
					<h2 class="mb-2 text-sm font-semibold">Aktivitas di kamera ini</h2>
					{#each [...sel.validations, ...sel.violations] as c (c.id)}
						<a href={href(`/operator/antrean/${c.id}`)} class="mb-2 flex items-center gap-2 rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm hover:border-ink-400">
							<div class="min-w-0">
								<div class="plate truncate">{plateLabel(c.plate)}</div>
								<div class="text-xs text-ink-500">#{c.id} · {caseDurationMin(c, s.now)} mnt</div>
							</div>
							<span class="ml-auto"><StatusPill {c} size="xs" /></span>
							<ArrowRight class="size-3.5 text-ink-400" />
						</a>
					{/each}
					{#each sel.tracked as t (t.id)}
						<div class="mb-2 flex items-center gap-2 rounded-lg border border-dashed border-ink-300 px-3 py-2 text-sm text-ink-600">
							<span class="plate">{plateLabel(t.plate)}</span>
							<span class="tabular ml-auto text-xs">berhenti {fmtMMSS(t.elapsedSec)} · belum dihitung</span>
						</div>
					{/each}
					{#if !sel.validations.length && !sel.violations.length && !sel.tracked.length}
						<p class="text-sm text-ink-500">Tidak ada kendaraan berhenti di zona larangan.</p>
					{/if}
					<p class="mt-2 flex items-center gap-1 text-[11px] text-ink-500"><Maximize2 class="size-3" />Klik ganda tile untuk membuka kasus di antrean.</p>
				</div>
			</aside>
		{/if}
	</div>
</Guard>
