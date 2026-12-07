<script lang="ts">
	// Batang vertikal satu seri (magnitudo). Ujung data membulat 4px, gap 2px, tooltip per batang.
	let {
		data,
		height = 160,
		format = (n: number) => String(n),
		unit = '',
		highlight = [] as number[],
		ariaLabel
	}: { data: { label: string; value: number; tick?: boolean }[]; height?: number; format?: (n: number) => string; unit?: string; highlight?: number[]; ariaLabel: string } = $props();
	let hover = $state<number | null>(null);
	const max = $derived(Math.max(1, ...data.map((d) => d.value)));
	let W = $state(600);
	const padB = 22;
	const padT = 8;
	const bw = $derived(W / data.length);
	const y = (v: number) => padT + (height - padB - padT) * (1 - v / max);
	const r = 4;
	function barPath(x: number, w: number, v: number) {
		const top = y(v);
		const base = height - padB;
		const h = base - top;
		if (h <= 0) return '';
		const rr = Math.min(r, h, w / 2);
		return `M${x},${base} V${top + rr} Q${x},${top} ${x + rr},${top} H${x + w - rr} Q${x + w},${top} ${x + w},${top + rr} V${base} Z`;
	}
</script>

<div class="relative" bind:clientWidth={W}>
	<svg viewBox="0 0 {W || 600} {height}" class="block w-full" style="height:{height}px" role="img" aria-label={ariaLabel} onmouseleave={() => (hover = null)}>
		{#each [0.5, 1] as g (g)}
			<line x1="0" x2={W} y1={y(max * g)} y2={y(max * g)} stroke="var(--color-ink-200)" stroke-width="1" />
		{/each}
		<line x1="0" x2={W} y1={height - padB} y2={height - padB} stroke="var(--color-ink-300)" />
		{#each data as d, i (i)}
			{@const x = i * bw + 1}
			{@const w = bw - 2}
			<path d={barPath(x, w, d.value)} fill={highlight.includes(i) ? 'var(--color-amber-500)' : hover === i ? 'var(--color-ink-700)' : 'var(--color-ink-900)'} />
			<!-- area hover lebih besar dari batang -->
			<rect x={i * bw} y="0" width={bw} height={height - padB} fill="transparent" role="presentation" onmouseenter={() => (hover = i)} />
			{#if d.tick !== false}
				<text x={x + w / 2} y={height - 6} text-anchor="middle" font-size="11" fill="var(--color-ink-500)" class="tabular">{d.label}</text>
			{/if}
		{/each}
	</svg>
	{#if hover !== null}
		{@const d = data[hover]}
		<div
			class="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-md bg-ink-900 px-2 py-1 text-xs whitespace-nowrap text-white shadow"
			style="left:{((hover + 0.5) / data.length) * 100}%; top:{(y(d.value) / height) * 100}%"
		>
			<span class="text-ink-300">{d.label}</span> · <b class="tabular">{format(d.value)}</b>{unit}
		</div>
	{/if}
</div>
