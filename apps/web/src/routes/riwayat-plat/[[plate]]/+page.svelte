<script lang="ts">
	import { page } from '$app/state';
	import { app, href, go } from '$lib/app.svelte';
	import {
		caseDurationMin, fmtDate, fmtTime, isVerified, normPlate, plateCases, repeatCount, repeatOffenders, startOfDay,
		type ViolationCase
	} from '$shared';
	import Guard from '$lib/components/ui/Guard.svelte';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Panel from '$lib/components/ui/Panel.svelte';
	import Pill from '$lib/components/ui/Pill.svelte';
	import StatusPill from '$lib/components/ui/StatusPill.svelte';
	import BarChart from '$lib/components/charts/BarChart.svelte';
	import { Search, ShieldCheck, FileClock } from '@lucide/svelte';

	const s = $derived(app.state!);
	const plateParam = $derived(page.params.plate ? decodeURIComponent(page.params.plate) : '');
	let q = $state('');
	$effect(() => {
		q = plateParam;
	});

	const history = $derived(app.state && plateParam ? plateCases(app.state, plateParam) : []);
	const plate = $derived(history[0]?.plate ?? plateParam);
	const n30 = $derived(app.state && plate ? repeatCount(app.state, plate) : 0);
	const verified = $derived(history.filter(isVerified));
	const mode = <T,>(arr: T[]) => {
		const m = new Map<T, number>();
		for (const x of arr) m.set(x, (m.get(x) ?? 0) + 1);
		return [...m.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
	};
	const topCam = $derived(mode(verified.map((c) => c.cameraId)));
	const topHour = $derived(mode(verified.map((c) => Math.floor(new Date(c.detectedAt).getHours() / 2) * 2)));
	const lastAction = $derived(verified.find((c) => c.outcome));
	const weekly = $derived.by(() => {
		if (!app.state) return [];
		const end = startOfDay(s.now) + 86400000;
		return Array.from({ length: 12 }, (_, k) => {
			const w = 11 - k;
			const to = end - w * 7 * 86400000;
			const n = verified.filter((c) => {
				const t = new Date(c.detectedAt).getTime();
				return t >= to - 7 * 86400000 && t < to;
			}).length;
			return { label: w === 0 ? 'M-0' : `M-${w}`, value: n, tick: w % 3 === 0 };
		});
	});
	const offenders = $derived(app.state ? repeatOffenders(app.state, startOfDay(s.now) - 29 * 86400000, startOfDay(s.now) + 86400000).slice(0, 8) : []);
	const p2 = (n: number) => String(n).padStart(2, '0');
	const actionLabel = (c: ViolationCase) =>
		c.status === 'ditutup' ? (c.outcome ?? '').replace(/^./, (x) => x.toUpperCase()) : c.status === 'dikirim' || c.status === 'validasi' ? 'Menunggu' : c.status === 'eskalasi' ? 'Eskalasi' : c.status === 'ditolak' ? 'Ditolak operator' : 'Dicatat';

	function submit(e: SubmitEvent) {
		e.preventDefault();
		if (q.trim()) go(`/riwayat-plat/${encodeURIComponent(q.trim().toUpperCase())}`);
	}
</script>

<Guard screen="riwayat-plat">
	<PageHeader title="Riwayat Plat Nomor" subtitle="Operator, petugas, dan pimpinan memakai data yang sama. Setiap pelanggaran tertaut ke bukti dan tindakannya.">
		<Pill tone="outline"><ShieldCheck class="size-3.5" />Retensi {s.retentionDays} hari sesuai UU PDP</Pill>
	</PageHeader>

	<form class="mb-4 flex max-w-xl gap-2" onsubmit={submit}>
		<div class="relative flex-1">
			<Search class="pointer-events-none absolute top-2.5 left-3 size-4 text-ink-400" />
			<input class="field plate pl-9 uppercase" bind:value={q} placeholder="Cari plat, mis. AB 1234 XY" aria-label="Cari plat" />
		</div>
		<button class="btn-primary">Cari</button>
	</form>

	{#if !plateParam}
		<Panel title="Pelanggar berulang · 30 hari terakhir" class="max-w-xl">
			<ul class="divide-y divide-ink-200">
				{#each offenders as [p, n] (p)}
					<li><a class="flex items-center py-2.5 hover:text-ink-600" href={href(`/riwayat-plat/${encodeURIComponent(p)}`)}><span class="plate">{p}</span><span class="ml-auto"><Pill tone="amber">{n}×</Pill></span></a></li>
				{/each}
			</ul>
		</Panel>
	{:else if !history.length}
		<div class="rounded-xl border border-dashed border-ink-300 p-10 text-center text-sm text-ink-600">
			Tidak ada riwayat untuk plat <b class="plate">{plateParam}</b> dalam masa retensi {s.retentionDays} hari.
		</div>
	{:else}
		<div class="grid gap-4 lg:grid-cols-[320px_1fr]">
			<Panel title="Profil pelanggar" step={2}>
				<div class="plate text-2xl">{plate}</div>
				{#if n30 >= 2}<Pill tone="amber" class="mt-1">Pelanggar berulang</Pill>{/if}
				<dl class="mt-4 grid grid-cols-2 gap-3 text-sm">
					<div class="col-span-2 rounded-lg bg-white p-3"><dt class="text-ink-500">Pelanggaran 30 hari</dt><dd class="font-display tabular text-2xl font-semibold">{n30} kali</dd></div>
					<div><dt class="text-ink-500">Lokasi tersering</dt><dd class="font-semibold">{topCam ? `${topCam} · ${s.cameras.find((c) => c.id === topCam)?.label}` : '—'}</dd></div>
					<div><dt class="text-ink-500">Jam tersering</dt><dd class="tabular font-semibold">{topHour !== undefined ? `${p2(topHour)}:00–${p2(topHour + 2)}:00` : '—'}</dd></div>
					<div class="col-span-2"><dt class="text-ink-500">Tindakan terakhir</dt><dd class="font-semibold">{lastAction ? `${actionLabel(lastAction)} · ${fmtDate(lastAction.closedAt ?? lastAction.detectedAt)}` : '—'}</dd></div>
				</dl>
				<div class="mt-5">
					<h3 class="mb-1 text-[13px] font-semibold">Frekuensi per minggu</h3>
					<BarChart data={weekly} height={120} ariaLabel="Frekuensi pelanggaran per minggu" unit=" pelanggaran" />
				</div>
			</Panel>

			<Panel title="Riwayat pelanggaran" step={3}>
				<div class="overflow-x-auto">
					<table class="w-full text-sm">
						<thead class="text-left text-xs text-ink-500">
							<tr class="border-b border-ink-200"><th class="py-2 pr-3 font-medium">Waktu</th><th class="pr-3 font-medium">Kamera</th><th class="pr-3 font-medium">Durasi</th><th class="pr-3 font-medium">Status</th><th class="pr-3 font-medium">Tindakan</th><th class="font-medium">Bukti</th></tr>
						</thead>
						<tbody>
							{#each history as c (c.id)}
								<tr class="border-b border-ink-100">
									<td class="tabular py-2.5 pr-3">{fmtDate(c.detectedAt)} {fmtTime(c.detectedAt)}</td>
									<td class="pr-3">{c.cameraId}</td>
									<td class="tabular pr-3">{caseDurationMin(c, s.now)} mnt</td>
									<td class="pr-3"><StatusPill {c} size="xs" /></td>
									<td class="pr-3">{actionLabel(c)}</td>
									<td><a class="inline-flex items-center gap-1 underline" href={href(`/audit/${c.id}`)}><FileClock class="size-3.5" />Lihat</a></td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
				<p class="mt-3 text-xs text-ink-500">Data plat di luar masa retensi otomatis dihapus. Kasus ditolak tetap ditampilkan agar operator melihat konteks penuh, tetapi tidak dihitung sebagai pelanggaran.</p>
			</Panel>
		</div>
	{/if}
</Guard>
