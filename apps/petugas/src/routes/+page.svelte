<script lang="ts">
	import { app, go } from '$lib/app.svelte';
	import ConnBadge from '$lib/ConnBadge.svelte';
	import { ChevronRight, Server, ShieldCheck } from '@lucide/svelte';
	import { asset } from '$app/paths';

	let showServer = $state(false);
	let url = $state('');
	$effect(() => {
		if (app.officerId && app.state) go('/tugas', { replaceState: true });
	});
	$effect(() => {
		url = app.apiUrl;
	});
</script>

<div class="bg-ink-900 px-6 pt-[calc(40px+env(safe-area-inset-top))] pb-10 text-white">
	<img src={asset('/favicon.svg')} alt="" class="size-12" />
	<h1 class="mt-4 text-2xl font-semibold">Petugas Lapangan</h1>
	<p class="mt-1 text-sm text-ink-300">Deteksi Parkir Liar · Pemkot Yogyakarta</p>
	<div class="mt-4"><ConnBadge /></div>
</div>

<div class="-mt-5 rounded-t-3xl bg-paper px-5 pt-6">
	<h2 class="text-[15px] font-semibold">Masuk sebagai</h2>
	<p class="mb-3 text-xs text-ink-500">{app.state?.site ?? 'Memuat data…'}</p>
	<div class="space-y-2.5">
		{#each app.state?.officers ?? [] as o (o.id)}
			<button class="flex w-full items-center gap-3 rounded-2xl border border-ink-200 bg-white p-3.5 text-left active:bg-ink-100" onclick={() => app.login(o.id)}>
				<span class="grid size-11 place-items-center rounded-full bg-ink-900 font-display text-lg font-bold text-amber-400">{o.code.slice(-1)}</span>
				<span class="min-w-0 flex-1">
					<span class="block font-semibold">{o.name}</span>
					<span class="block text-xs text-ink-500">{o.code} · {o.area}</span>
				</span>
				<ChevronRight class="size-5 text-ink-400" />
			</button>
		{/each}
	</div>
	<p class="mt-4 flex items-start gap-2 text-xs text-ink-500"><ShieldCheck class="mt-0.5 size-4 shrink-0" />Prototype: pemilihan petugas menggantikan login SSO. Produksi memakai akun per petugas dan akses per peran.</p>

	<button class="mt-6 flex items-center gap-2 text-sm font-medium text-ink-700" onclick={() => (showServer = !showServer)}><Server class="size-4" />Pengaturan server</button>
	{#if showServer}
		<div class="mt-2 rounded-2xl border border-ink-200 bg-white p-4">
			<label class="label" for="api">Alamat mock API</label>
			<input id="api" class="field" inputmode="url" bind:value={url} placeholder="http://192.168.1.10:8787" />
			<p class="mt-1.5 text-[11px] text-ink-500">Isi IP laptop yang menjalankan <code>npm run dev</code>. Kosongkan untuk mode demo lokal.</p>
			<button class="btn-primary mt-3 w-full" onclick={() => app.setApi(url)}>Simpan & hubungkan</button>
		</div>
	{/if}
</div>
