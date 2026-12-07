<script lang="ts">
	// Garis multi-seri dengan legenda, label langsung di ujung, dan crosshair + tooltip.
	type Series = { name: string; values: number[]; dashed?: boolean; color: string };
	let { labels, series, height = 170, ariaLabel }: { labels: string[]; series: Series[]; height?: number; ariaLabel: string } = $props();
	let W = $state(600);
	const padL = 8, padR = 84, padT = 10, padB = 24;
	const max = $derived(Math.max(1, ...series.flatMap((s) => s.values)) * 1.1);
	const x = (i: number) => padL + (i / Math.max(1, labels.length - 1)) * (W - padL - padR);
	const y = (v: number) => padT + (height - padT - padB) * (1 - v / max);
	let hover = $state<number | null>(null);
	let svg: SVGSVGElement | undefined = $state();
	function move(e: PointerEvent) {
		if (!svg) return;
		const rect = svg.getBoundingClientRect();
		const px = ((e.clientX - rect.left) / rect.width) * W;
		const i = Math.round(((px - padL) / (W - padL - padR)) * (labels.length - 1));
		hover = Math.max(0, Math.min(labels.length - 1, i));
	}
</script>

<div class="mb-2 flex gap-4 text-xs text-ink-600">
	{#each series as s (s.name)}
		<span class="flex items-center gap-1.5"><svg width="18" height="6"><line x1="0" x2="18" y1="3" y2="3" stroke={s.color} stroke-width="2" stroke-dasharray={s.dashed ? '4 3' : undefined} /></svg>{s.name}</span>
	{/each}
</div>
<div class="relative" bind:clientWidth={W}>
	<svg bind:this={svg} viewBox="0 0 {W || 600} {height}" class="block w-full touch-none" style="height:{height}px" role="img" aria-label={ariaLabel} onpointermove={move} onpointerleave={() => (hover = null)}>
		{#each [0.5, 1] as g (g)}<line x1={padL} x2={W - padR} y1={y((max / 1.1) * g)} y2={y((max / 1.1) * g)} stroke="var(--color-ink-200)" />{/each}
		<line x1={padL} x2={W - padR} y1={height - padB} y2={height - padB} stroke="var(--color-ink-300)" />
		{#each labels as l, i (i)}
			{#if (labels.length - 1 - i) % 2 === 0}
				<text x={x(i)} y={height - 7} font-size="11" fill="var(--color-ink-500)" text-anchor={i === 0 ? 'start' : i === labels.length - 1 ? 'end' : 'middle'}>{l}</text>
			{/if}
		{/each}
		{#if hover !== null}<line x1={x(hover)} x2={x(hover)} y1={padT} y2={height - padB} stroke="var(--color-ink-400)" stroke-dasharray="3 3" />{/if}
		{#each series as s (s.name)}
			<polyline points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke={s.color} stroke-width="2" stroke-dasharray={s.dashed ? '6 4' : undefined} stroke-linejoin="round" stroke-linecap="round" />
			<text x={x(s.values.length - 1) + 8} y={y(s.values[s.values.length - 1]) + 4} font-size="11.5" fill="var(--color-ink-700)">{s.name}</text>
			{#if hover !== null}<circle cx={x(hover)} cy={y(s.values[hover])} r="4.5" fill={s.color} stroke="var(--color-panel)" stroke-width="2" />{/if}
		{/each}
	</svg>
	{#if hover !== null}
		<div class="pointer-events-none absolute top-0 z-10 rounded-md bg-ink-900 px-2.5 py-1.5 text-xs text-white shadow" style="left:{Math.min(70, (x(hover) / W) * 100)}%">
			<div class="mb-0.5 text-ink-300">{labels[hover]}</div>
			{#each series as s (s.name)}<div class="tabular">{s.name}: <b>{s.values[hover]}</b></div>{/each}
		</div>
	{/if}
</div>
