<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { isNative, requestNotifPermission } from '$lib/native';
	import ConnBadge from '$lib/ConnBadge.svelte';
	import { LogOut, Server, BellRing, Smartphone } from '@lucide/svelte';

	let url = $state('');
	$effect(() => {
		url = app.apiUrl;
	});
	const o = $derived(app.officer);
</script>

<header class="bg-ink-900 px-5 pt-[calc(18px+env(safe-area-inset-top))] pb-6 text-white">
	<div class="flex items-center gap-3">
		<span class="grid size-14 place-items-center rounded-full bg-ink-800 font-display text-2xl font-bold text-amber-400">{o?.code.slice(-1)}</span>
		<div>
			<div class="font-display text-lg font-semibold">{o?.name}</div>
			<div class="text-xs text-ink-300">{o?.code} · {o?.area}</div>
		</div>
	</div>
</header>

<div class="space-y-3 p-4">
	<div class="flex items-center rounded-2xl border border-ink-200 bg-white p-4">
		<div>
			<div class="font-semibold">Status bertugas</div>
			<div class="text-xs text-ink-500">Saat tidak bertugas, kasus baru dialihkan ke petugas lain.</div>
		</div>
		<input
			type="checkbox"
			class="ml-auto size-5 accent-ink-900"
			checked={o?.onDuty}
			onchange={(e) => o && app.act({ type: 'officer-duty', officerId: o.id, onDuty: e.currentTarget.checked }, e.currentTarget.checked ? 'Anda bertugas' : 'Anda tidak bertugas')}
			aria-label="Status bertugas"
		/>
	</div>

	<div class="rounded-2xl border border-ink-200 bg-white p-4">
		<div class="mb-2 flex items-center gap-2 font-semibold"><Server class="size-4" />Server<span class="ml-auto rounded-full bg-ink-900 text-white"><ConnBadge /></span></div>
		<input class="field" inputmode="url" bind:value={url} placeholder="http://192.168.1.10:8787" aria-label="Alamat server" />
		<button class="btn-primary mt-2 w-full" onclick={() => app.setApi(url)}>Simpan & hubungkan ulang</button>
		<p class="mt-2 text-[11px] text-ink-500">Mode demo lokal aktif bila server tidak terjangkau: data disimulasikan di perangkat dan tidak tersinkron dengan Command Center.</p>
	</div>

	{#if isNative()}
		<button class="btn-ghost w-full justify-start rounded-2xl border border-ink-200 bg-white p-4" onclick={async () => app.flash((await requestNotifPermission()) ? 'Notifikasi aktif' : 'Izin notifikasi ditolak')}><BellRing class="size-4" />Aktifkan notifikasi</button>
	{:else}
		<p class="flex items-start gap-2 rounded-2xl bg-ink-100 p-4 text-xs text-ink-600"><Smartphone class="mt-0.5 size-4 shrink-0" />Berjalan di browser. Build Android memakai Capacitor untuk kamera, getar, dan notifikasi sistem.</p>
	{/if}

	<button class="btn-outline w-full py-3" onclick={() => app.logout()}><LogOut class="size-4" />Keluar</button>
	<p class="text-center text-[11px] text-ink-400">Prototype v0.1 · Volantis · Sistem Operasi AI Berdaulat</p>
</div>
