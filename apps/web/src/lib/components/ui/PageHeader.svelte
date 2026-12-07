<script lang="ts">
	import type { Snippet } from 'svelte';
	let { title, subtitle, children }: { title: string; subtitle?: string; children?: Snippet } = $props();
</script>

<header class="mb-4 flex flex-wrap items-end gap-3">
	<div class="min-w-0">
		<h1 class="text-[22px] leading-tight font-semibold text-ink-900">{title}</h1>
		{#if subtitle}<p class="mt-0.5 text-sm text-ink-600">{subtitle}</p>{/if}
	</div>
	<div class="ml-auto flex flex-wrap items-center gap-2">{@render children?.()}</div>
</header>
