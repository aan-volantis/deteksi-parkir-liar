<script lang="ts">
	import { page } from '$app/state';
	import { onDestroy } from 'svelte';
	import { app, go } from '$lib/app.svelte';
	import { canViewAggregateMovement, casesBetween, destinationCounts, fmtTime, isVerified, plateLabel, startOfDay, todayCases, type Destination } from '$shared';
	import Guard from '$lib/components/ui/Guard.svelte';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Panel from '$lib/components/ui/Panel.svelte';
	import Pill from '$lib/components/ui/Pill.svelte';
	import Segmented from '$lib/components/ui/Segmented.svelte';
	import SiteMap from '$sharedui/SiteMap.svelte';
	import HBarChart from '$lib/components/charts/HBarChart.svelte';
	import { Play, Lock } from '@lucide/svelte';

	const s = $derived(app.state!);
	let view = $state<'kasus' | 'agregat'>('kasus');
	const canAgg = $derived(canViewAggregateMovement(app.role));
	$effect(() => {
		if (!canAgg) view = 'kasus';
	});
	let period = $state<'1' | '7' | '30'>('1');
	let dest = $state<Destination | null>(null);

	const list = $derived(
		app.state ? todayCases(app.state).filter((c) => c.trail.length && c.status !== 'dicatat').sort((a, b) => b.detectedAt.localeCompare(a.detectedAt)) : []
	);
	const current = $derived((page.params.id && s?.cases.find((c) => c.id === page.params.id)) || list[0]);

	// replay
	let progress = $state(1);
	let raf = 0;
	function replay() {
		cancelAnimationFrame(raf);
		const t0 = performance.now();
		const dur = 900 * Math.max(1, (current?.trail.length ?? 1) - 1);
		const step = (t: number) => {
			progress = Math.min(1, (t - t0) / dur);
			if (progress < 1) raf = requestAnimationFrame(step);
		};
		progress = 0;
		raf = requestAnimationFrame(step);
	}
	onDestroy(() => cancelAnimationFrame(raf));
	$effect(() => {
		void current?.id;
		progress = 1;
	});

	// agregat
	const day0 = $derived(app.state ? startOfDay(s.now) : 0);
	const aggCases = $derived(app.state ? casesBetween(app.state, day0 - (Number(period) - 1) * 86400000, day0 + 86400000).filter(isVerified) : []);
	const destCounts = $derived(destinationCounts(aggCases));
	const flows = $derived.by(() => {
		const m = new Map<string, { cameraId: string; dest: Destination; n: number }>();
		for (const c of aggCases) {
			if (!c.destination) continue;
			const k = `${c.cameraId}|${c.destination}`;
			const e = m.get(k) ?? { cameraId: c.cameraId, dest: c.destination, n: 0 };
			e.n++;
			m.set(k, e);
		}
		return [...m.values()];
	});
	const avgStay = $derived.by(() => {
		const xs = list.filter((c) => c.trail.some((p) => p.label === 'Kembali ke kendaraan')).map((c) => {
			const back = c.trail.find((p) => p.label === 'Kembali ke kendaraan')!;
			return (new Date(back.at).getTime() - new Date(c.trail[0].at).getTime()) / 60000;
		});
		return xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null;
	});
</script>

<Guard screen="pergerakan">
	<PageHeader title="Pergerakan Pengendara Setelah Parkir" subtitle="Ke mana pengendara pergi setelah memarkir kendaraan secara liar — dilacak antar-kamera.">
		{#if canAgg}<Segmented bind:value={view} options={[{ value: 'kasus', label: 'Per kasus' }, { value: 'agregat', label: 'Agregat' }]} />{/if}
		{#if view === 'agregat'}<Segmented bind:value={period} options={[{ value: '1', label: 'Hari ini' }, { value: '7', label: '7 hari' }, { value: '30', label: '30 hari' }]} />{:else}<Pill tone="outline">Hari ini</Pill>{/if}
		<Pill tone="dark"><Lock class="size-3" />Akses terbatas</Pill>
	</PageHeader>

	{#if view === 'kasus'}
		<div class="grid gap-4 xl:grid-cols-[250px_1fr]">
			<Panel title="Kasus hari ini" bodyClass="space-y-2 overflow-y-auto xl:max-h-[calc(100dvh-190px)]">
				{#each list as c (c.id)}
					<button
						class="w-full rounded-lg border bg-white px-3 py-2 text-left {current?.id === c.id ? 'border-ink-900 ring-1 ring-ink-900' : 'border-ink-200 hover:border-ink-400'}"
						onclick={() => go(`/pergerakan/${c.id}`)}
					>
						<div class="plate">{plateLabel(c.plate)}</div>
						<div class="tabular text-[13px] text-ink-600">{fmtTime(c.detectedAt)} → {c.destination}</div>
					</button>
				{:else}<p class="text-sm text-ink-500">Belum ada jejak hari ini.</p>{/each}
			</Panel>

			<Panel title={current ? `Jejak di denah lokasi · ${plateLabel(current.plate)}` : 'Jejak di denah lokasi'}>
				{#snippet actions()}
					{#if current}<button class="btn-outline py-1.5 text-xs" onclick={replay}><Play class="size-3.5" />Putar ulang jejak</button>{/if}
				{/snippet}
				<SiteMap cameras={s.cameras} trail={current?.trail ?? []} {progress} highlightDest={current?.destination ?? null} />
				<p class="mt-1 text-[11px] text-ink-500">Denah skematik (ilustrasi). Produk memakai denah atau peta lokasi asli.</p>
				{#if current}
					<ol class="mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
						{#each current.trail as p, i (i)}
							<li class="flex gap-2.5 rounded-lg border border-ink-200 bg-white p-2.5 transition-opacity {progress < 1 && i > Math.floor(progress * (current.trail.length - 1)) ? 'opacity-30' : ''}">
								<span class="grid size-6 shrink-0 place-items-center rounded-full bg-amber-500 text-xs font-bold text-ink-950">{i + 1}</span>
								<div class="text-[13px]">
									<div class="tabular font-semibold">{fmtTime(p.at)} · {p.cameraId}</div>
									<div class="text-ink-600">{p.label}</div>
								</div>
							</li>
						{/each}
					</ol>
					<p class="mt-3 text-[11px] text-ink-500">Jejak dipakai petugas untuk menemukan pengendara. Data pergerakan mengikuti aturan retensi UU PDP.</p>
				{/if}
			</Panel>
		</div>
	{:else}
		<div class="grid gap-4 xl:grid-cols-[1fr_340px]">
			<Panel title="Aliran zona larangan → tujuan">
				{#snippet actions()}<span class="text-[11px] text-ink-500">tebal garis = jumlah pengendara</span>{/snippet}
				<SiteMap cameras={s.cameras} {flows} highlightDest={dest} />
			</Panel>
			<div class="flex flex-col gap-4">
				<Panel title="Tujuan teratas">
					<HBarChart data={destCounts.map((d) => ({ label: d.dest, value: d.n }))} />
					<div class="mt-3 flex flex-wrap gap-1.5">
						{#each destCounts as d (d.dest)}
							<button class="rounded-full border px-2.5 py-0.5 text-xs {dest === d.dest ? 'border-ink-900 bg-ink-900 text-white' : 'border-ink-300'}" onclick={() => (dest = dest === d.dest ? null : d.dest)}>{d.dest}</button>
						{/each}
					</div>
				</Panel>
				<Panel title="Ringkasan">
					<dl class="space-y-2 text-sm">
						<div class="flex"><dt class="text-ink-600">Kasus dengan jejak</dt><dd class="tabular ml-auto font-semibold">{aggCases.length}</dd></div>
						<div class="flex"><dt class="text-ink-600">Tujuan dominan</dt><dd class="ml-auto font-semibold">{destCounts[0]?.dest ?? '—'}</dd></div>
						<div class="flex"><dt class="text-ink-600">Rata-rata lama ditinggal (hari ini)</dt><dd class="tabular ml-auto font-semibold">{avgStay !== null ? `${avgStay} mnt` : '—'}</dd></div>
					</dl>
					<p class="mt-3 text-xs text-ink-500">Insight ini menjadi dasar penataan kantong parkir resmi di dekat tujuan dominan.</p>
				</Panel>
			</div>
		</div>
	{/if}
</Guard>
