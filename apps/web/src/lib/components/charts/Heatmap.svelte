<script lang="ts">
	// Heatmap sekuensial satu hue (navy): lebih gelap = lebih banyak pelanggaran.
	let { rows, cols, unit = 'pelanggaran', onselect }: { rows: { label: string; cells: number[] }[]; cols: string[]; unit?: string; onselect?: (row: number, col: number) => void } = $props();
	const max = $derived(Math.max(1, ...rows.flatMap((r) => r.cells)));
	const STEPS = ['#eceef2', '#c3c9d4', '#9aa3b5', '#6b7891', '#47587a', '#2a3f66', '#13213c'];
	const color = (n: number) => (n === 0 ? STEPS[0] : STEPS[Math.min(STEPS.length - 1, 1 + Math.floor((n / max) * (STEPS.length - 1.01)))]);
	let hover = $state<[number, number] | null>(null);
</script>

<div class="text-[12px]">
	<div class="grid gap-[2px]" style="grid-template-columns: 72px repeat({cols.length}, minmax(0,1fr));">
		{#each rows as r, i (r.label)}
			<div class="flex items-center pr-2 text-ink-600">{r.label}</div>
			{#each r.cells as n, j (j)}
				<button
					class="relative h-8 rounded-[3px] outline-offset-1 {hover && hover[0] === i && hover[1] === j ? 'outline-2 outline-amber-500' : ''}"
					style="background:{color(n)}"
					aria-label="{r.label} jam {cols[j]}: {n} {unit}"
					onmouseenter={() => (hover = [i, j])}
					onmouseleave={() => (hover = null)}
					onclick={() => onselect?.(i, j)}
				>
					{#if hover && hover[0] === i && hover[1] === j}
						<span class="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 -translate-x-1/2 rounded bg-ink-900 px-2 py-1 whitespace-nowrap text-white shadow">{r.label} · {cols[j]} — <b>{n}</b> {unit}</span>
					{/if}
				</button>
			{/each}
		{/each}
		<div></div>
		{#each cols as c (c)}<div class="pt-1 text-center text-ink-500">{c}</div>{/each}
	</div>
	<div class="mt-3 flex items-center gap-2 text-[11px] text-ink-500">
		<span>Sedikit</span>
		{#each STEPS as s (s)}<span class="h-2.5 w-5 rounded-[2px]" style="background:{s}"></span>{/each}
		<span>Banyak</span>
	</div>
</div>
