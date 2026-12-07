<script lang="ts">
	import '../app.css';
	import { onMount, type Snippet } from 'svelte';
	import { page } from '$app/state';
	import { app, go, href } from '$lib/app.svelte';
	import { setupBackButton } from '$lib/native';
	import { BellRing, ListTodo, ScanSearch, UserRound } from '@lucide/svelte';
	import { fly } from 'svelte/transition';

	let { children }: { children: Snippet } = $props();
	const path = $derived(__HASH_ROUTER__ ? page.url.hash.replace(/^#/, '') || '/' : page.url.pathname);
	const loggedIn = $derived(!!app.officerId);
	const myOpen = $derived(app.myCases.filter((c) => c.status === 'dikirim').length);

	onMount(() => {
		app.init();
		setupBackButton(() => path === '/tugas' || path === '/');
		const open = (e: Event) => go(`/tugas/${(e as CustomEvent).detail}`);
		window.addEventListener('open-case', open);
		return () => window.removeEventListener('open-case', open);
	});

	$effect(() => {
		// belum login → layar masuk
		if (app.state && !app.officerId && path !== '/') go('/', { replaceState: true });
	});

	const tabs = [
		{ p: '/tugas', l: 'Tugas', icon: ListTodo },
		{ p: '/cek-plat', l: 'Cek plat', icon: ScanSearch },
		{ p: '/akun', l: 'Akun', icon: UserRound }
	];
</script>

<div class="min-h-dvh bg-ink-900 sm:py-6">
	<div class="relative mx-auto flex min-h-dvh max-w-[440px] flex-col overflow-hidden bg-paper sm:min-h-[calc(100dvh-48px)] sm:rounded-[28px] sm:shadow-2xl">
		<div class="flex-1 pb-[calc(76px+env(safe-area-inset-bottom))]" class:pb-6={!loggedIn}>
			{@render children()}
		</div>

		{#if app.banner}
			<button
				transition:fly={{ y: -40, duration: 220 }}
				class="absolute inset-x-3 top-[calc(10px+env(safe-area-inset-top))] z-40 flex items-start gap-3 rounded-2xl bg-ink-900 p-3.5 text-left text-white shadow-xl"
				onclick={() => {
					const id = app.banner!.id;
					app.banner = null;
					go(`/tugas/${id}`);
				}}
			>
				<span class="grid size-9 shrink-0 place-items-center rounded-full bg-amber-500 text-ink-950"><BellRing class="size-4.5" /></span>
				<span class="min-w-0">
					<span class="block text-[13px] font-semibold">{app.banner.title}</span>
					<span class="plate block truncate text-[13px] text-ink-200">{app.banner.body}</span>
				</span>
			</button>
		{/if}

		{#if app.toast}
			<div transition:fly={{ y: 20, duration: 180 }} class="absolute inset-x-6 bottom-[calc(90px+env(safe-area-inset-bottom))] z-40 rounded-xl bg-ink-900 px-4 py-3 text-center text-sm text-white shadow-lg">{app.toast}</div>
		{/if}

		{#if loggedIn && path !== '/'}
			<nav class="absolute inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-ink-200 bg-panel pb-[env(safe-area-inset-bottom)]">
				{#each tabs as t (t.p)}
					{@const active = path.startsWith(t.p)}
					<a href={href(t.p)} class="relative flex flex-col items-center gap-0.5 py-2.5 text-[11.5px] font-medium {active ? 'text-ink-900' : 'text-ink-500'}">
						<t.icon class="size-5.5 {active ? 'text-amber-600' : ''}" />
						{t.l}
						{#if t.p === '/tugas' && myOpen}<span class="tabular absolute top-1.5 left-[calc(50%+6px)] rounded-full bg-amber-500 px-1.5 text-[10px] font-bold text-ink-950">{myOpen}</span>{/if}
					</a>
				{/each}
			</nav>
		{/if}
	</div>
</div>
