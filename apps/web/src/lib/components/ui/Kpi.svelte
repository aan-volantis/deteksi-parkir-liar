<script lang="ts">
	import type { Snippet } from 'svelte';
	let { label, value, hint, tone = 'default', icon }: { label: string; value: string; hint?: string; tone?: 'default' | 'amber' | 'bad'; icon?: Snippet } = $props();
</script>

<div class="rounded-xl border border-ink-200 bg-panel px-4 py-3.5">
	<div class="flex items-center gap-2 text-[13px] text-ink-600">{@render icon?.()}{label}</div>
	<div class="font-display tabular mt-1 text-[28px] leading-tight font-semibold {tone === 'amber' ? 'text-amber-600' : tone === 'bad' ? 'text-bad' : 'text-ink-900'}">
		{value}
	</div>
	{#if hint}<div class="mt-0.5 text-xs text-ink-500">{hint}</div>{/if}
</div>
