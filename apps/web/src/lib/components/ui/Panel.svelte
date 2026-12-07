<script lang="ts">
	import type { Snippet } from 'svelte';
	let {
		title,
		step,
		actions,
		children,
		class: cls = '',
		bodyClass = ''
	}: { title?: string; step?: number; actions?: Snippet; children: Snippet; class?: string; bodyClass?: string } = $props();
</script>

<section class="flex min-h-0 flex-col rounded-xl border border-ink-200 bg-panel {cls}">
	{#if title || actions}
		<header class="flex items-center gap-2 px-4 pt-3.5 pb-2">
			{#if step}<span class="grid size-5 place-items-center rounded-full bg-amber-500 text-[11px] font-bold text-ink-950">{step}</span>{/if}
			{#if title}<h2 class="text-[15px] font-semibold text-ink-900">{title}</h2>{/if}
			<div class="ml-auto flex items-center gap-2">{@render actions?.()}</div>
		</header>
	{/if}
	<div class="min-h-0 flex-1 px-4 pb-4 {bodyClass}">{@render children()}</div>
</section>
