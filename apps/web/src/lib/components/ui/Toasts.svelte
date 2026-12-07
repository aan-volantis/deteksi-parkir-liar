<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { CircleCheck, CircleAlert, Info } from '@lucide/svelte';
	import { fly } from 'svelte/transition';
</script>

<div class="pointer-events-none fixed right-4 bottom-4 z-50 flex w-80 flex-col gap-2" aria-live="polite">
	{#each app.toasts as t (t.id)}
		<div transition:fly={{ y: 12, duration: 180 }} class="pointer-events-auto flex items-start gap-2 rounded-lg px-3 py-2.5 text-sm shadow-lg {t.kind === 'err' ? 'bg-bad text-white' : 'bg-ink-900 text-white'}">
			{#if t.kind === 'ok'}<CircleCheck class="mt-0.5 size-4 shrink-0 text-amber-400" />{:else if t.kind === 'err'}<CircleAlert class="mt-0.5 size-4 shrink-0" />{:else}<Info class="mt-0.5 size-4 shrink-0 text-amber-400" />{/if}
			<span>{t.text}</span>
		</div>
	{/each}
</div>
