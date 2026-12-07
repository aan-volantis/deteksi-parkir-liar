<script lang="ts">
	import '../app.css';
	import { onMount, type Snippet } from 'svelte';
	import { page } from '$app/state';
	import { asset } from '$app/paths';
	import { app, href, go } from '$lib/app.svelte';
	import { NAV, ROLE_HOME } from '$lib/nav';
	import { canAccess, fmtTime, fmtDateLong, ROLES, type Role } from '$shared';
	import Toasts from '$lib/components/ui/Toasts.svelte';
	import DemoPanel from '$lib/components/DemoPanel.svelte';
	import { Lock, Radio, WifiOff, HardDrive, Menu, X } from '@lucide/svelte';

	let { children }: { children: Snippet } = $props();
	let mobileOpen = $state(false);

	onMount(() => app.init());

	const groups = [...new Set(NAV.map((n) => n.group))];
	const path = $derived(__HASH_ROUTER__ ? page.url.hash.replace(/^#/, '') || '/' : page.url.pathname);
	const counts = $derived.by(() => {
		const s = app.state;
		if (!s) return {} as Record<string, number>;
		return {
			antrean: s.cases.filter((c) => c.status === 'validasi').length,
			pimpinan: s.cases.filter((c) => c.status === 'eskalasi' && c.escalation?.status === 'menunggu').length
		} as Record<string, number>;
	});

	function changeRole(r: Role) {
		app.setRole(r);
		const cur = NAV.find((n) => path.startsWith(n.path));
		if (!cur || !canAccess(r, cur.screen)) go(ROLE_HOME[r]);
	}
</script>

<div class="flex min-h-dvh">
	<!-- Sidebar -->
	<aside
		class="print:hidden fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-ink-900 text-ink-200 transition-transform lg:translate-x-0 {mobileOpen ? 'translate-x-0' : '-translate-x-full'}"
	>
		<div class="flex items-center gap-2.5 px-5 pt-5 pb-4">
			<img src={asset('/favicon.svg')} alt="" class="size-8" />
			<div class="leading-tight">
				<div class="font-display text-[15px] font-semibold text-white">Parkir Liar · CV</div>
				<div class="text-[11px] text-ink-400">Volantis · Sistem Operasi AI Berdaulat</div>
			</div>
			<button class="ml-auto lg:hidden" onclick={() => (mobileOpen = false)} aria-label="Tutup menu"><X class="size-5" /></button>
		</div>
		<div class="mx-4 mb-3 rounded-lg bg-ink-800 px-3 py-2 text-[12px]">
			<div class="text-ink-400">Lokasi</div>
			<div class="font-medium text-white">{app.state?.site ?? 'Memuat…'}</div>
			{#if app.state}<div class="tabular mt-0.5 text-ink-400">{fmtDateLong(app.state.now)} · {fmtTime(app.state.now)}</div>{/if}
		</div>

		<nav class="flex-1 overflow-y-auto px-3 pb-3">
			{#each groups as g (g)}
				<div class="mt-3 mb-1 px-2 text-[10.5px] font-semibold tracking-wider text-ink-400 uppercase">{g}</div>
				{#each NAV.filter((n) => n.group === g) as n (n.path)}
					{@const active = path.startsWith(n.path)}
					{@const ok = canAccess(app.role, n.screen)}
					<a
						href={href(n.path)}
						onclick={() => (mobileOpen = false)}
						class="group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13.5px] transition {active
							? 'bg-amber-500 font-semibold text-ink-950'
							: ok
								? 'text-ink-100 hover:bg-ink-800'
								: 'text-ink-500 hover:bg-ink-800/60'}"
					>
						<n.icon class="size-4 shrink-0" />
						<span class="truncate">{n.label}</span>
						{#if !ok}<Lock class="ml-auto size-3.5 opacity-70" />{:else if counts[n.screen]}
							<span class="tabular ml-auto rounded-full px-1.5 text-[11px] font-bold {active ? 'bg-ink-900 text-white' : 'bg-amber-500 text-ink-950'}">{counts[n.screen]}</span>
						{/if}
					</a>
				{/each}
			{/each}
		</nav>

		<div class="border-t border-ink-800 p-4">
			<label class="mb-1 block text-[11px] text-ink-400" for="role">Masuk sebagai (simulasi peran)</label>
			<select
				id="role"
				class="w-full rounded-lg border border-ink-700 bg-ink-800 px-2.5 py-2 text-[13px] text-white focus:outline-none"
				value={app.role}
				onchange={(e) => changeRole(e.currentTarget.value as Role)}
			>
				{#each ROLES as r (r.id)}<option value={r.id}>{r.label}</option>{/each}
			</select>
			<div class="mt-3 flex items-center gap-2 text-[12px]">
				{#if app.mode === 'live' && app.connected}
					<Radio class="size-3.5 text-good-100" /><span class="text-ink-200">Live · mock API terhubung</span>
				{:else if app.mode === 'live'}
					<WifiOff class="size-3.5 text-amber-400" /><span class="text-amber-400">Terputus, menyambung ulang…</span>
				{:else if app.mode === 'lokal'}
					<HardDrive class="size-3.5 text-amber-400" /><span class="text-ink-200">Mode lokal (simulasi di browser)</span>
				{:else}
					<span class="text-ink-400">Menghubungkan…</span>
				{/if}
				<DemoPanel />
			</div>
		</div>
	</aside>

	{#if mobileOpen}<button class="fixed inset-0 z-30 bg-ink-950/40 lg:hidden" aria-label="Tutup menu" onclick={() => (mobileOpen = false)}></button>{/if}

	<main class="min-w-0 flex-1 lg:pl-64 print:pl-0">
		<div class="sticky top-0 z-20 flex items-center gap-3 border-b print:hidden border-ink-200 bg-paper/90 px-4 py-2.5 backdrop-blur lg:hidden">
			<button onclick={() => (mobileOpen = true)} aria-label="Buka menu"><Menu class="size-5" /></button>
			<span class="font-display font-semibold">Parkir Liar · CV</span>
		</div>
		<div class="mx-auto max-w-[1440px] px-4 py-5 lg:px-7">
			{@render children()}
		</div>
	</main>
</div>
<Toasts />
