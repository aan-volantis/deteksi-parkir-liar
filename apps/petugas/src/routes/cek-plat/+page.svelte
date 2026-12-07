<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { fmtDate, fmtTime, STATUS_LABEL } from '$shared';
	import { Search, ShieldCheck } from '@lucide/svelte';

	let q = $state('');
	let result = $state<Awaited<ReturnType<typeof app.lookupPlate>> | null>(null);
	let busy = $state(false);
	async function search(e: SubmitEvent) {
		e.preventDefault();
		if (!q.trim()) return;
		busy = true;
		try {
			result = await app.lookupPlate(q.trim());
		} finally {
			busy = false;
		}
	}
</script>

<header class="bg-ink-900 px-5 pt-[calc(18px+env(safe-area-inset-top))] pb-5 text-white">
	<h1 class="text-lg font-semibold">Cek plat</h1>
	<p class="text-xs text-ink-300">Riwayat pelanggaran untuk memilih teguran atau sanksi.</p>
	<form class="mt-3 flex gap-2" onsubmit={search}>
		<div class="relative flex-1">
			<Search class="pointer-events-none absolute top-3 left-3 size-4 text-ink-400" />
			<input class="field plate py-2.5 pl-9 uppercase" bind:value={q} placeholder="AB 1234 XY" autocapitalize="characters" aria-label="Plat nomor" />
		</div>
		<button class="btn-amber" disabled={busy}>Cari</button>
	</form>
</header>

<div class="p-4">
	{#if result}
		{#if result.cases.length}
			<div class="rounded-2xl border border-ink-200 bg-white p-4">
				<div class="plate text-xl">{result.plate}</div>
				<div class="mt-2 flex items-end gap-2">
					<span class="font-display tabular text-3xl font-semibold">{result.count30}×</span>
					<span class="pb-1 text-sm text-ink-600">dalam 30 hari</span>
					{#if result.count30 >= 2}<span class="mb-1 ml-auto rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-bold text-ink-950">Pelanggar berulang</span>{/if}
				</div>
				<p class="mt-1 text-xs text-ink-500">{result.count30 >= 3 ? 'Saran: sanksi (pelanggaran ke-3 atau lebih).' : result.count30 === 2 ? 'Saran: teguran tertulis.' : 'Saran: teguran lisan.'}</p>
			</div>
			<ul class="mt-3 divide-y divide-ink-100 rounded-2xl border border-ink-200 bg-white px-4">
				{#each result.cases as c (c.id)}
					<li class="flex items-center py-2.5 text-sm">
						<span class="tabular w-28 text-ink-600">{fmtDate(c.detectedAt)} {fmtTime(c.detectedAt)}</span>
						<span>{c.cameraId}</span>
						<span class="ml-auto capitalize">{c.outcome ?? STATUS_LABEL[c.status].toLowerCase()}</span>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="rounded-2xl border border-dashed border-ink-300 p-8 text-center text-sm text-ink-600">Tidak ada riwayat untuk <b class="plate">{result.plate}</b>.</p>
		{/if}
	{/if}
	<p class="mt-4 flex items-start gap-2 text-[11.5px] text-ink-500"><ShieldCheck class="mt-0.5 size-3.5 shrink-0" />Data plat disimpan {app.state?.retentionDays ?? 90} hari sesuai UU PDP dan hanya untuk keperluan penindakan.</p>
</div>
