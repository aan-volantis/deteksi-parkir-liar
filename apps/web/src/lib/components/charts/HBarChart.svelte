<script lang="ts">
	// Batang horizontal satu seri dengan label langsung (nilai di ujung batang).
	let { data, format = (n: number) => String(n), max: maxProp }: { data: { label: string; value: number; sub?: string }[]; format?: (n: number) => string; max?: number } = $props();
	const max = $derived(maxProp ?? Math.max(1, ...data.map((d) => d.value)));
	let hover = $state<number | null>(null);
</script>

<ul class="space-y-2">
	{#each data as d, i (d.label)}
		<li class="grid grid-cols-[64px_1fr] items-center gap-2 text-[13px]" onmouseenter={() => (hover = i)} onmouseleave={() => (hover = null)}>
			<span class="truncate text-ink-600" title={d.sub ?? d.label}>{d.label}</span>
			<div class="flex items-center gap-2">
				<div class="h-3.5 rounded-r-[4px] transition-colors {hover === i ? 'bg-ink-700' : 'bg-ink-900'}" style="width:{Math.max(1.5, (d.value / max) * 78)}%"></div>
				<span class="tabular text-xs font-semibold text-ink-800">{format(d.value)}</span>
			</div>
		</li>
	{/each}
</ul>
