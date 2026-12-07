<script lang="ts">
	import type { Snippet } from 'svelte';
	import { canAccess, ACCESS, ROLES, type ScreenId } from '$shared';
	import { Lock } from '@lucide/svelte';
	import { app } from '$lib/app.svelte';
	let { screen, children }: { screen: ScreenId; children: Snippet } = $props();
	const allowed = $derived(canAccess(app.role, screen));
	const who = $derived(ACCESS[screen].map((r) => ROLES.find((x) => x.id === r)?.label).filter(Boolean));
</script>

{#if !app.state}
	<div class="grid h-64 place-items-center text-sm text-ink-500">Memuat data…</div>
{:else if allowed}
	{@render children()}
{:else}
	<div class="mx-auto mt-16 max-w-md rounded-xl border border-ink-200 bg-panel p-8 text-center">
		<Lock class="mx-auto size-8 text-amber-600" />
		<h2 class="mt-3 text-lg font-semibold">Akses terbatas</h2>
		<p class="mt-1 text-sm text-ink-600">
			Peran <b>{app.roleDef.label}</b> tidak memiliki akses ke layar ini. Akses diberikan untuk: {who.join(', ')}.
		</p>
		<p class="mt-3 text-xs text-ink-500">Ganti peran di panel kiri bawah untuk simulasi Access Control.</p>
	</div>
{/if}
