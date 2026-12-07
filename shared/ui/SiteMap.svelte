<script lang="ts">
	// Denah skematik (ilustrasi). Produk memakai denah atau peta lokasi asli.
	import { DESTINATIONS, MAP, type Camera, type Destination, type TrailPoint } from '$shared';

	let {
		cameras,
		trail = [],
		progress = 1,
		flows = [],
		highlightDest = null,
		highlightCamera = null,
		marker = null,
		onpick
	}: {
		cameras: Camera[];
		trail?: TrailPoint[];
		progress?: number;
		flows?: { cameraId: string; dest: Destination; n: number }[];
		highlightDest?: Destination | null;
		highlightCamera?: string | null;
		/** Penanda posisi kamera baru (mode pilih posisi) */
		marker?: { x: number; y: number } | null;
		/** Bila diisi, klik denah mengembalikan koordinat denah */
		onpick?: (x: number, y: number) => void;
	} = $props();
	let svgEl: SVGSVGElement | undefined = $state();
	function pick(e: MouseEvent) {
		if (!onpick || !svgEl) return;
		const pt = svgEl.createSVGPoint();
		pt.x = e.clientX;
		pt.y = e.clientY;
		const p = pt.matrixTransform(svgEl.getScreenCTM()!.inverse());
		onpick(Math.round(p.x), Math.round(p.y));
	}
	/** Aksesibilitas: panah menggeser penanda 10 unit (Shift: 40) */
	function nudge(e: KeyboardEvent) {
		if (!onpick) return;
		const d = e.shiftKey ? 40 : 10;
		const m = marker ?? { x: MAP.width / 2, y: MAP.height / 2 };
		const delta: Record<string, [number, number]> = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] };
		const v = delta[e.key];
		if (!v) return;
		e.preventDefault();
		onpick(m.x + v[0], m.y + v[1]);
	}

	// titik-titik yang sudah "terlewati" berdasarkan progress replay
	const segs = $derived(Math.max(0, trail.length - 1));
	const pos = $derived.by(() => {
		if (!trail.length) return null;
		const f = progress * segs;
		const i = Math.min(segs - 1, Math.floor(f));
		if (segs === 0) return trail[0];
		const t = f - i;
		const a = trail[i], b = trail[Math.min(trail.length - 1, i + 1)];
		return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
	});
	const shown = $derived(trail.filter((_, i) => i <= Math.floor(progress * segs + 0.0001)));
	const maxFlow = $derived(Math.max(1, ...flows.map((f) => f.n)));
</script>

{#snippet body()}
	<!-- bangunan tujuan -->
	{#each Object.entries(DESTINATIONS) as [name, d] (name)}
		{#if name !== 'Stasiun'}
			<rect x={d.x - d.w / 2} y={MAP.shopsY} width={d.w} height={MAP.shopsH} rx="4" fill="#fff" stroke={highlightDest === name ? '#e8a33d' : '#c3c9d4'} stroke-width={highlightDest === name ? 3 : 1.5} />
			<text x={d.x} y={MAP.shopsY + MAP.shopsH / 2 + 5} text-anchor="middle" font-size="16" font-weight="600" fill="#13213c">{name}</text>
		{/if}
	{/each}
	<!-- trotoar, jalan, zona -->
	<rect x="0" y={MAP.sidewalkNorthY - 10} width={MAP.width} height="16" fill="#e4e6ea" />
	<rect x="0" y={MAP.roadTop} width={MAP.width} height={MAP.roadBottom - MAP.roadTop} fill="#b9bfca" />
	<line x1="0" x2={MAP.width} y1={(MAP.roadTop + MAP.roadBottom) / 2} y2={(MAP.roadTop + MAP.roadBottom) / 2} stroke="#fff" stroke-width="3" stroke-dasharray="22 16" />
	<rect x="40" y={MAP.zoneTop} width={MAP.width - 80} height={MAP.zoneBottom - MAP.zoneTop} fill="#e8a33d" fill-opacity="0.18" stroke="#c7841f" stroke-width="1.6" stroke-dasharray="8 5" />
	<text x={MAP.width - 50} y={MAP.zoneTop + 24} text-anchor="end" font-size="13" font-weight="600" fill="#c7841f">Zona larangan parkir</text>
	<!-- stasiun -->
	<rect x="200" y={MAP.stationTop} width="600" height="95" rx="4" fill="#d6dae1" stroke={highlightDest === 'Stasiun' ? '#e8a33d' : 'none'} stroke-width="3" />
	<text x="500" y={MAP.stationTop + 58} text-anchor="middle" font-size="18" font-weight="700" fill="#13213c">Stasiun</text>

	<!-- aliran agregat -->
	{#each flows as f, i (i)}
		{@const c = cameras.find((x) => x.id === f.cameraId)}
		{@const d = DESTINATIONS[f.dest]}
		{#if c}
			<path
				d="M{c.mapX},{MAP.zoneTop + 18} C{c.mapX},{MAP.sidewalkNorthY} {d.x},{MAP.sidewalkNorthY + 30} {d.x},{f.dest === 'Stasiun' ? MAP.stationTop : MAP.shopsY + MAP.shopsH}"
				fill="none" stroke="#13213c" stroke-opacity={highlightDest && highlightDest !== f.dest ? 0.08 : 0.25 + 0.5 * (f.n / maxFlow)} stroke-width={1.5 + 9 * (f.n / maxFlow)} stroke-linecap="round"
			/>
		{/if}
	{/each}

	<!-- kamera -->
	{#each cameras as c (c.id)}
		{#if highlightCamera === c.id}<circle cx={c.mapX} cy={c.mapY} r="17" fill="none" stroke="#e8a33d" stroke-width="3" />{/if}
		<circle cx={c.mapX} cy={c.mapY} r="9" fill={c.status !== 'online' ? '#9aa3b5' : '#13213c'} stroke="#fff" stroke-width="2" />
		<text x={c.mapX + (c.mapX > 960 ? -14 : 13)} y={c.mapY + (c.mapY < 200 ? -10 : 22)} font-size="12.5" font-weight="600" fill="#2a3f66" text-anchor={c.mapX > 960 ? 'end' : 'start'}>{c.id}</text>
	{/each}

	{#if marker}
		<circle cx={marker.x} cy={marker.y} r="16" fill="#e8a33d" fill-opacity="0.3" stroke="#c7841f" stroke-width="2.5" />
		<circle cx={marker.x} cy={marker.y} r="6" fill="#c7841f" />
	{/if}

	<!-- jejak per kasus -->
	{#if shown.length}
		<polyline points={[...shown.map((p) => `${p.x},${p.y}`), pos ? `${pos.x},${pos.y}` : ''].join(' ')} fill="none" stroke="#c7841f" stroke-width="3.5" stroke-dasharray="9 6" stroke-linecap="round" />
		{#each shown as p, i (i)}
			<circle cx={p.x} cy={p.y} r="14" fill="#e8a33d" stroke="#13213c" stroke-width="1.5" />
			<text x={p.x} y={p.y + 5} text-anchor="middle" font-size="14" font-weight="700" fill="#0b1428">{i + 1}</text>
		{/each}
		{#if pos && progress < 1}<circle cx={pos.x} cy={pos.y} r="7" fill="#13213c" stroke="#fff" stroke-width="2.5" />{/if}
	{/if}
{/snippet}

{#if onpick}
	<svg bind:this={svgEl} viewBox="0 0 {MAP.width} {MAP.height + 20}" class="w-full cursor-crosshair" role="button" tabindex="0" aria-label="Denah: klik atau gunakan tombol panah untuk menandai posisi kamera" onclick={pick} onkeydown={nudge}>{@render body()}</svg>
{:else}
	<svg viewBox="0 0 {MAP.width} {MAP.height + 20}" class="w-full" role="img" aria-label="Denah lokasi dan jejak pengendara">{@render body()}</svg>
{/if}

