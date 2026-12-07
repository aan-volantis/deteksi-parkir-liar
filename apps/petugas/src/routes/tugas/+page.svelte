<script lang="ts">
	import { app, href } from '$lib/app.svelte';
	import { caseDurationMin, fmtAgo, fmtTime, plateLabel, repeatCount, startOfDay, type ViolationCase } from '$shared';
	import ConnBadge from '$lib/ConnBadge.svelte';
	import { ChevronRight, Footprints, Info, Siren } from '@lucide/svelte';

	let tab = $state<'aktif' | 'eskalasi' | 'selesai'>('aktif');
	const s = $derived(app.state);
	const mine = $derived(app.myCases);
	const day0 = $derived(s ? startOfDay(s.now) : 0);
	const aktif = $derived(mine.filter((c) => c.status === 'dikirim').sort((a, b) => b.sentAt!.localeCompare(a.sentAt!)));
	const eskalasi = $derived(mine.filter((c) => c.status === 'eskalasi'));
	const selesai = $derived(
		mine.filter((c) => c.status === 'ditutup' && c.closedAt && new Date(c.closedAt).getTime() >= day0).sort((a, b) => b.closedAt!.localeCompare(a.closedAt!))
	);
	const list = $derived(tab === 'aktif' ? aktif : tab === 'eskalasi' ? eskalasi : selesai);
	const camLabel = (c: ViolationCase) => s?.cameras.find((x) => x.id === c.cameraId)?.label ?? '';
	const hour = $derived(s ? new Date(s.now).getHours() : 8);
</script>

<header class="bg-ink-900 px-5 pt-[calc(18px+env(safe-area-inset-top))] pb-5 text-white">
	<div class="flex items-center">
		<div>
			<div class="text-xs text-ink-300">Selamat {hour < 11 ? 'pagi' : hour < 15 ? 'siang' : hour < 18 ? 'sore' : 'malam'},</div>
			<div class="font-display text-lg font-semibold">{app.officer?.name ?? '…'}</div>
		</div>
		<div class="ml-auto"><ConnBadge /></div>
	</div>
	<div class="mt-4 grid grid-cols-3 gap-2 text-center">
		{#each [{ l: 'Aktif', v: aktif.length }, { l: 'Eskalasi', v: eskalasi.length }, { l: 'Selesai hari ini', v: selesai.length }] as k (k.l)}
			<div class="rounded-xl bg-ink-800 py-2.5">
				<div class="font-display tabular text-xl font-semibold {k.l === 'Aktif' && k.v ? 'text-amber-400' : ''}">{k.v}</div>
				<div class="text-[11px] text-ink-300">{k.l}</div>
			</div>
		{/each}
	</div>
	{#if app.officer && !app.officer.onDuty}
		<div class="mt-3 rounded-lg bg-amber-500 px-3 py-2 text-xs font-medium text-ink-950">Status Anda sedang tidak bertugas — kasus baru tidak dikirim ke Anda.</div>
	{/if}
</header>

<div class="px-4 pt-4">
	<h1 class="mb-2 text-[17px] font-semibold">Pelanggaran terverifikasi</h1>
	<div class="mb-3 inline-flex rounded-full bg-ink-200/70 p-0.5 text-xs font-medium">
		{#each [{ v: 'aktif', l: 'Aktif' }, { v: 'eskalasi', l: 'Eskalasi' }, { v: 'selesai', l: 'Selesai' }] as const as t (t.v)}
			<button class="rounded-full px-3.5 py-1.5 {tab === t.v ? 'bg-ink-900 text-white' : 'text-ink-700'}" onclick={() => (tab = t.v)}>{t.l}</button>
		{/each}
	</div>

	<ul class="space-y-2.5">
		{#each list as c (c.id)}
			{@const rep = s ? repeatCount(s, c.plate) : 0}
			<li>
				<a href={href(`/tugas/${c.id}`)} class="flex items-center gap-3 rounded-2xl border bg-white p-3.5 active:bg-ink-100 {c.status === 'dikirim' && !c.acknowledgedAt ? 'border-amber-500 ring-1 ring-amber-500' : 'border-ink-200'}">
					<div class="min-w-0 flex-1">
						<div class="flex items-center gap-2">
							<span class="font-semibold">{c.cameraId} · {camLabel(c)}</span>
							{#if c.status === 'dikirim' && !c.acknowledgedAt}<span class="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-ink-950">BARU</span>{/if}
						</div>
						<div class="plate mt-0.5 text-[15px]">{plateLabel(c.plate)}</div>
						<div class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-ink-600">
							{#if tab === 'selesai'}
								<span class="capitalize">{c.outcome}</span> · <span class="tabular">{fmtTime(c.closedAt!)}</span>
							{:else}
								<span class="tabular">Durasi {s ? caseDurationMin(c, s.now) : 0} menit</span>
								{#if rep >= 2}<span class="rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-semibold text-ink-950">Berulang {rep}×</span>{/if}
								{#if c.destination}<span class="inline-flex items-center gap-1"><Footprints class="size-3" />{c.destination}</span>{/if}
							{/if}
							{#if tab === 'eskalasi'}<span class="inline-flex items-center gap-1 text-bad"><Siren class="size-3" />{c.escalation?.status}</span>{/if}
						</div>
					</div>
					<div class="flex flex-col items-end gap-1">
						{#if c.sentAt && tab === 'aktif'}<span class="text-[11px] text-ink-500">{s ? fmtAgo(c.sentAt, s.now) : ''}</span>{/if}
						<ChevronRight class="size-5 text-ink-400" />
					</div>
				</a>
			</li>
		{:else}
			<li class="rounded-2xl border border-dashed border-ink-300 px-4 py-10 text-center text-sm text-ink-500">
				{tab === 'aktif' ? 'Belum ada pelanggaran untuk ditindak.' : tab === 'eskalasi' ? 'Tidak ada eskalasi.' : 'Belum ada kasus selesai hari ini.'}
			</li>
		{/each}
	</ul>
	<p class="mt-4 flex items-start gap-2 text-[11.5px] text-ink-500"><Info class="mt-0.5 size-3.5 shrink-0" />Hanya pelanggaran terverifikasi yang dikirim ke petugas. Kendaraan yang berhenti sesaat tidak pernah sampai ke sini.</p>
</div>
