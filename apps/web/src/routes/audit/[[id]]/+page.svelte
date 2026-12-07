<script lang="ts">
	import { page } from '$app/state';
	import { app, go } from '$lib/app.svelte';
	import {
		caseDurationMin, casesBetween, fmtDate, fmtDateLong, fmtTime, fmtTimeSec, normPlate, plateLabel, startOfDay, STATUS_LABEL,
		type ViolationCase
	} from '$shared';
	import Guard from '$lib/components/ui/Guard.svelte';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Panel from '$lib/components/ui/Panel.svelte';
	import Pill from '$lib/components/ui/Pill.svelte';
	import StatusPill from '$lib/components/ui/StatusPill.svelte';
	import LevelPill from '$lib/components/ui/LevelPill.svelte';
	import Segmented from '$lib/components/ui/Segmented.svelte';
	import CameraFeed from '$sharedui/CameraFeed.svelte';
	import { Printer, Download, Search, Lock, Eye, Image } from '@lucide/svelte';

	const s = $derived(app.state!);
	let tab = $state<'kasus' | 'konfigurasi'>('kasus');
	let period = $state<'1' | '7' | '30'>('1');
	let q = $state('');
	const day0 = $derived(app.state ? startOfDay(s.now) : 0);
	const list = $derived(
		app.state
			? casesBetween(app.state, day0 - (Number(period) - 1) * 86400000, day0 + 86400000)
					.filter((c) => !q.trim() || c.id.includes(q.trim().replace('#', '')) || (c.plate && normPlate(c.plate).includes(normPlate(q))))
					.sort((a, b) => b.detectedAt.localeCompare(a.detectedAt))
			: []
	);
	const current = $derived<ViolationCase | undefined>((page.params.id && s?.cases.find((c) => c.id === page.params.id)) || list[0]);
	const cam = $derived(current ? s.cameras.find((c) => c.id === current.cameraId) : null);
	const zone = $derived(current ? (s.zones.find((z) => z.id === current.zoneId) ?? null) : null);
	const summary = (c: ViolationCase) =>
		c.status === 'ditutup' ? `Ditutup · ${c.outcome}` : c.status === 'ditolak' ? 'Ditolak operator' : c.status === 'eskalasi' ? `Eskalasi · ${c.escalation?.status}` : STATUS_LABEL[c.status];
	const photoSrc = (p: string) => app.photoUrl(p);

	function downloadJson() {
		if (!current) return;
		const blob = new Blob([JSON.stringify({ kasus: $state.snapshot(current), diekspor: new Date().toISOString(), oleh: app.roleDef.actor }, null, 2)], { type: 'application/json' });
		const a = document.createElement('a');
		a.href = URL.createObjectURL(blob);
		a.download = `laporan-bukti-${current.id}.json`;
		a.click();
		URL.revokeObjectURL(a.href);
	}
</script>

<Guard screen="audit">
	<div class="print:hidden">
		<PageHeader title="Audit Trail Penindakan" subtitle="Setiap langkah sistem dan manusia tercatat bersama buktinya — termasuk kasus yang ditolak operator.">
			<Segmented bind:value={tab} options={[{ value: 'kasus', label: 'Kasus' }, { value: 'konfigurasi', label: 'Perubahan konfigurasi' }]} />
			<Pill tone="dark"><Lock class="size-3" />Akses terbatas</Pill>
			<Pill tone="outline"><Eye class="size-3" />Hanya-baca</Pill>
		</PageHeader>

		{#if tab === 'kasus'}
			<div class="grid gap-4 xl:grid-cols-[320px_1fr]">
				<Panel title="Kasus" step={1}>
					{#snippet actions()}<Segmented bind:value={period} options={[{ value: '1', label: 'Hari ini' }, { value: '7', label: '7 hr' }, { value: '30', label: '30 hr' }]} />{/snippet}
					<div class="relative mb-2">
						<Search class="pointer-events-none absolute top-2.5 left-3 size-4 text-ink-400" />
						<input class="field pl-9" placeholder="Cari #nomor atau plat" bind:value={q} />
					</div>
					<ul class="space-y-2 overflow-y-auto xl:max-h-[calc(100dvh-280px)]">
						{#each list.slice(0, 150) as c (c.id)}
							<li>
								<button class="w-full rounded-lg border bg-white px-3 py-2 text-left {current?.id === c.id ? 'border-ink-900 ring-1 ring-ink-900' : 'border-ink-200 hover:border-ink-400'}" onclick={() => go(`/audit/${c.id}`)}>
									<div class="font-semibold">#{c.id} · <span class="plate">{plateLabel(c.plate)}</span></div>
									<div class="text-[13px] text-ink-600">{fmtDate(c.detectedAt)} {fmtTime(c.detectedAt)} · {summary(c)}</div>
								</button>
							</li>
						{:else}<li class="py-6 text-center text-sm text-ink-500">Tidak ada kasus.</li>{/each}
					</ul>
				</Panel>

				{#if current && cam}
					<Panel title="Jejak kasus #{current.id}" step={2}>
						{#snippet actions()}
							<button class="btn-ghost py-1.5 text-xs" onclick={downloadJson}><Download class="size-3.5" />JSON</button>
							<button class="btn-outline py-1.5 text-xs" onclick={() => window.print()}><Printer class="size-3.5" />Ekspor laporan bukti</button>
						{/snippet}
						<div class="grid gap-5 lg:grid-cols-[1fr_280px]">
							<ol class="relative space-y-4 border-l-2 border-ink-200 pl-5">
								{#each current.events as e, i (i)}
									<li class="relative">
										<span class="absolute top-1.5 -left-[27px] size-3 rounded-full border-2 border-panel {e.actorType === 'sistem' ? 'bg-ink-400' : 'bg-amber-500'}"></span>
										<div class="text-sm"><span class="tabular font-semibold">{fmtTimeSec(e.at)}</span> · <span class="font-semibold text-amber-600">{e.actor}</span>{#if fmtDate(e.at) !== fmtDate(current.detectedAt)}<span class="text-ink-500"> · {fmtDate(e.at)}</span>{/if}</div>
										<div class="text-[13.5px] text-ink-700">{e.text}</div>
									</li>
								{/each}
							</ol>
							<div class="space-y-3">
								<div class="aspect-video overflow-hidden rounded-lg bg-ink-900"><CameraFeed camera={cam} {zone} cases={[current]} now={current.closedAt ?? s.now} highlightId={current.id} /></div>
								<dl class="grid grid-cols-2 gap-2 text-[13px]">
									<div><dt class="text-ink-500">Plat</dt><dd class="plate">{plateLabel(current.plate)}</dd></div>
									<div><dt class="text-ink-500">Status</dt><dd><StatusPill c={current} size="xs" /></dd></div>
									<div><dt class="text-ink-500">Durasi</dt><dd class="tabular font-semibold">{caseDurationMin(current, s.now)} mnt</dd></div>
									<div><dt class="text-ink-500">Confidence</dt><dd><LevelPill level={current.level} /></dd></div>
								</dl>
								{#if current.photos.length}
									<div>
										<div class="mb-1 text-xs text-ink-500">Foto lapangan</div>
										<div class="flex gap-2">
											{#each current.photos as p, i (i)}
												{@const src = photoSrc(p)}
												{#if src}<img {src} alt="Foto bukti {i + 1}" class="h-16 w-24 rounded-md object-cover" />{:else}<div class="grid h-16 w-24 place-items-center rounded-md bg-ink-200 text-ink-500"><Image class="size-5" /></div>{/if}
											{/each}
										</div>
									</div>
								{/if}
							</div>
						</div>
					</Panel>
				{/if}
			</div>
		{:else}
			<Panel title="Perubahan konfigurasi zona, ambang, dan tarif">
				<ul class="space-y-3">
					{#each [...s.configLog].reverse() as e, i (i)}
						<li class="border-l-2 border-amber-500 pl-3 text-sm">
							<div class="tabular text-xs text-ink-500">{fmtDate(e.at)} {fmtTimeSec(e.at)} · <b class="text-amber-600">{e.actor}</b></div>
							<div>{e.text}</div>
						</li>
					{/each}
				</ul>
			</Panel>
		{/if}
	</div>

	<!-- Laporan bukti untuk dicetak / disimpan PDF -->
	{#if current && cam}
		<article class="hidden text-[12pt] text-black print:block">
			<header class="mb-4 border-b-2 border-black pb-2">
				<div class="text-[10pt]">PROTOTYPE · Contoh format laporan bukti (data simulasi) · Volantis</div>
				<h1 class="text-[18pt] font-bold">Laporan Bukti Pelanggaran Parkir #{current.id}</h1>
				<div class="text-[10pt]">Dicetak {fmtDateLong(s.now)} {fmtTime(s.now)} oleh {app.roleDef.actor} · {s.site}</div>
			</header>
			<table class="mb-4 w-full text-[11pt]">
				<tbody>
					<tr><td class="w-48 py-0.5">Plat nomor</td><td class="font-mono font-bold">{plateLabel(current.plate)}</td></tr>
					<tr><td class="py-0.5">Kendaraan</td><td>{current.vehicleType} · {current.vehicleColor}</td></tr>
					<tr><td class="py-0.5">Lokasi</td><td>{cam.id} · {zone?.name} · {cam.location}</td></tr>
					<tr><td class="py-0.5">Waktu masuk zona</td><td>{fmtDateLong(current.detectedAt)} {fmtTimeSec(current.detectedAt)}</td></tr>
					<tr><td class="py-0.5">Durasi / ambang</td><td>{caseDurationMin(current, s.now)} menit / {current.thresholdMin} menit</td></tr>
					<tr><td class="py-0.5">Confidence model</td><td>{current.level} ({Math.round(current.confidence * 100)}%)</td></tr>
					<tr><td class="py-0.5">Status akhir</td><td>{summary(current)}</td></tr>
				</tbody>
			</table>
			<div class="mb-4 aspect-video w-[60%]"><CameraFeed camera={cam} {zone} cases={[current]} now={current.closedAt ?? s.now} /></div>
			<h2 class="mb-1 text-[13pt] font-bold">Jejak keputusan</h2>
			<table class="w-full border-collapse text-[10.5pt]">
				<thead><tr class="border-b border-black text-left"><th class="py-1">Waktu</th><th>Pelaku</th><th>Kejadian</th></tr></thead>
				<tbody>
					{#each current.events as e, i (i)}
						<tr class="border-b border-gray-300"><td class="py-1 pr-2 whitespace-nowrap">{fmtDate(e.at)} {fmtTimeSec(e.at)}</td><td class="pr-2">{e.actor}</td><td>{e.text}</td></tr>
					{/each}
				</tbody>
			</table>
			<p class="mt-6 text-[9pt]">AI mendeteksi dan memprioritaskan. Operator memvalidasi, petugas menindak, dan kewenangan tetap pada pejabat yang berwenang. Dokumen ini dihasilkan dari audit trail Volantis OS.</p>
		</article>
	{/if}
</Guard>
