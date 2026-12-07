<script lang="ts">
	// Feed kamera sintetis untuk prototype: adegan jalan, zona larangan, dan overlay deteksi model.
	// Produk memakai stream RTSP/HLS dari CCTV yang ada (bebas brand).
	import { caseDurationMin, fmtMMSS, fmtTimeSec, type Camera, type TrackedVehicle, type ViolationCase, type Zone } from '$shared';

	let {
		camera,
		zone,
		cases = [],
		tracked = [],
		now,
		compact = false,
		highlightId = null,
		showZone = true
	}: {
		camera: Camera;
		zone: Zone | null;
		cases?: ViolationCase[];
		tracked?: TrackedVehicle[];
		now: string;
		compact?: boolean;
		highlightId?: string | null;
		showZone?: boolean;
	} = $props();

	const W = 320;
	const H = 180;
	const seed = $derived(Number(camera.id.slice(1)));
	const pts = $derived(zone ? zone.polygon.map(([x, y]) => `${x * W},${y * H}`).join(' ') : '');
	const COLOR: Record<string, string> = { Hitam: '#1f2430', Putih: '#e9ecef', Silver: '#aab1bc', Merah: '#a8483b', 'Abu-abu': '#6b7280', Biru: '#3f5f8f' };
	const traffic = $derived(
		[0, 1, 2].map((i) => ({
			lane: i % 2,
			dur: 7 + ((seed * 3 + i * 5) % 7),
			delay: -((seed * 1.7 + i * 3.1) % 9),
			color: Object.values(COLOR)[(seed + i) % 6],
			moto: (seed + i) % 3 === 0
		}))
	);
	// Tata letak slot agar beberapa kendaraan di satu zona tidak saling menimpa
	const slots = $derived.by(() => {
		const poly = zone?.polygon ?? [[0.07, 0.55], [0.6, 0.5], [0.66, 0.74], [0.05, 0.8]];
		const xs = poly.map((p) => p[0]);
		const ys = poly.map((p) => p[1]);
		const minX = Math.min(...xs), maxX = Math.max(...xs);
		const midY = (Math.min(...ys) + Math.max(...ys)) / 2;
		const n = Math.max(1, Math.floor((maxX - minX - 0.04) / 0.2));
		const ids = [...cases.map((c) => c.id), ...tracked.map((t) => t.id)];
		const out: Record<string, [number, number, number, number]> = {};
		ids.forEach((id, i) => {
			out[id] = [minX + 0.03 + (i % n) * 0.2, midY - 0.075 + Math.floor(i / n) * 0.04, 0.16, 0.15];
		});
		return out;
	});
	const fmtBox = (b: [number, number, number, number]) => ({ x: b[0] * W, y: b[1] * H, w: b[2] * W, h: b[3] * H });
</script>

<svg viewBox="0 0 {W} {H}" class="block h-full w-full" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Tampilan kamera {camera.id}">
	<defs>
		<linearGradient id="sky-{camera.id}" x1="0" x2="0" y1="0" y2="1">
			<stop offset="0" stop-color="#5d6a80" />
			<stop offset="1" stop-color="#8a94a5" />
		</linearGradient>
		<linearGradient id="road-{camera.id}" x1="0" x2="0" y1="0" y2="1">
			<stop offset="0" stop-color="#6d7584" />
			<stop offset="1" stop-color="#535b69" />
		</linearGradient>
		<pattern id="noise-{camera.id}" width="6" height="6" patternUnits="userSpaceOnUse">
			<rect width="6" height="6" fill="#2a3346" />
			<rect width="2" height="2" x="1" y="3" fill="#3b4559" />
			<rect width="1" height="1" x="4" y="1" fill="#4b5569" />
		</pattern>
	</defs>

	{#if camera.status !== 'online'}
		<rect width={W} height={H} fill="url(#noise-{camera.id})" />
		<text x={W / 2} y={H / 2 + 4} text-anchor="middle" fill="#c3c9d4" font-size="13" font-family="Inter Variable, sans-serif">{camera.status === 'pemeliharaan' ? 'Dalam pemeliharaan' : 'Sinyal hilang'}</text>
	{:else}
		<!-- latar: fasad bangunan -->
		<rect width={W} height={H} fill="url(#sky-{camera.id})" />
		<rect y="20" width={W} height="62" fill="#7d8698" />
		{#each Array(9) as _, i}
			<rect x={10 + i * 35} y="32" width="22" height="16" rx="1.5" fill="#5f6879" opacity="0.8" />
			<rect x={10 + i * 35} y="56" width="22" height="18" rx="1.5" fill="#5f6879" opacity="0.6" />
		{/each}
		<!-- trotoar & jalan -->
		<rect y="82" width={W} height="10" fill="#9aa1ad" />
		<rect y="92" width={W} height={H - 92} fill="url(#road-{camera.id})" />
		<line x1="0" x2={W} y1="132" y2="132" stroke="#d6dae1" stroke-width="1.5" stroke-dasharray="12 10" opacity="0.7" />

		<!-- lalu lintas yang lewat (tidak dihitung) -->
		{#each traffic as v, i (i)}
			<g class="drive {v.lane ? 'left' : 'right'}" style="--dur:{v.dur}s; --delay:{v.delay}s">
				<g transform="translate(0 {v.lane ? 140 : 108})">
					{#if v.moto}
						<rect width="14" height="8" rx="3" fill={v.color} />
					{:else}
						<rect width="34" height="14" rx="4" fill={v.color} />
						<rect x="6" y="2" width="20" height="5" rx="1.5" fill="#cfd6e0" opacity="0.55" />
					{/if}
				</g>
			</g>
		{/each}

		{#if showZone && zone?.active}
			<polygon points={pts} fill="#e8a33d" fill-opacity="0.16" stroke="#e8a33d" stroke-width="1.4" stroke-dasharray="5 3" />
			{#if !compact}
				<text x={zone.polygon[0][0] * W + 4} y={zone.polygon[0][1] * H - 5} fill="#fdf6ea" font-size="9" font-weight="600" font-family="Inter Variable, sans-serif">Zona larangan parkir</text>
			{/if}
		{/if}

		<!-- kendaraan berhenti, belum lewat ambang -->
		{#each tracked as t (t.id)}
			{@const b = fmtBox(slots[t.id] ?? t.bbox)}
			<g>
				<rect x={b.x + 4} y={b.y + 6} width={b.w - 8} height={b.h - 10} rx="4" fill={COLOR[t.vehicleColor] ?? '#444'} />
				<rect x={b.x} y={b.y} width={b.w} height={b.h} fill="none" stroke="#ffffff" stroke-width="1.2" stroke-dasharray="3 2" />
				{#if compact}
					<rect x={b.x} y={b.y - 11} width="28" height="11" fill="#13213c" />
					<text x={b.x + 3} y={b.y - 3} fill="#fff" font-size="8" class="tabular" font-family="Inter Variable, sans-serif">{fmtMMSS(t.elapsedSec)}</text>
				{:else}
					<rect x={b.x + b.w + 3} y={b.y} width="78" height="22" fill="#13213c" />
					<text x={b.x + b.w + 7} y={b.y + 9} fill="#fff" font-size="8" font-family="Inter Variable, sans-serif">Berhenti {fmtMMSS(t.elapsedSec)}</text>
					<text x={b.x + b.w + 7} y={b.y + 18} fill="#c3c9d4" font-size="7.5" font-family="Inter Variable, sans-serif">belum dihitung</text>
				{/if}
			</g>
		{/each}

		<!-- kasus aktif -->
		{#each cases as c (c.id)}
			{@const b = fmtBox(slots[c.id] ?? c.bbox)}
			{@const hl = highlightId === c.id}
			{@const pending = c.status === 'validasi'}
			<g opacity={highlightId && !hl ? 0.55 : 1}>
				<rect x={b.x + 4} y={b.y + 6} width={b.w - 8} height={b.h - 10} rx="4" fill={COLOR[c.vehicleColor] ?? '#444'} />
				<rect x={b.x} y={b.y} width={b.w} height={b.h} fill="none" stroke="#e8a33d" stroke-width={hl ? 2.4 : 1.6} stroke-dasharray={pending ? '4 2' : undefined} />
				<rect x={b.x} y={b.y + b.h + 1} width={compact ? 44 : 78} height={compact ? 11 : 13} fill="#e8a33d" />
				<text x={b.x + 3} y={b.y + b.h + (compact ? 9 : 10.5)} fill="#0b1428" font-size={compact ? 7.5 : 8.5} font-weight="700" font-family="Inter Variable, sans-serif">
					{pending ? 'Validasi' : 'Melanggar'} · {caseDurationMin(c, now)} mnt
				</text>
				{#if !compact && c.plate}
					<rect x={b.x} y={b.y - 13} width="52" height="12" fill="#fff" stroke="#13213c" stroke-width="0.8" />
					<text x={b.x + 26} y={b.y - 4} text-anchor="middle" fill="#13213c" font-size="8" font-weight="700" font-family="ui-monospace, monospace">{c.plate}</text>
				{/if}
			</g>
		{/each}
	{/if}

	<!-- overlay info kamera -->
	{#if !compact}
		<rect x="6" y="6" width="98" height="14" rx="2" fill="#0b1428" opacity="0.72" />
		<text x="11" y="16" fill="#fff" font-size="8.5" font-weight="600" font-family="Inter Variable, sans-serif">{camera.id} · {camera.label}</text>
	{/if}
	{#if camera.status === 'online'}
		<circle cx={W - (compact ? 10 : 62)} cy={compact ? 10 : 13} r="2.6" fill="#e5484d" class="blink" />
		{#if !compact}
			<text x={W - 56} y="16" fill="#fff" font-size="8" class="tabular" font-family="Inter Variable, sans-serif">{fmtTimeSec(now)}</text>
		{/if}
	{/if}
</svg>

<style>
	.drive {
		animation: var(--dur) linear var(--delay) infinite;
	}
	.drive.right {
		animation-name: drive-right;
	}
	.drive.left {
		animation-name: drive-left;
	}
	@keyframes drive-right {
		from {
			transform: translateX(-60px);
		}
		to {
			transform: translateX(380px);
		}
	}
	@keyframes drive-left {
		from {
			transform: translateX(380px);
		}
		to {
			transform: translateX(-60px);
		}
	}
	.blink {
		animation: blink 1.4s steps(2, start) infinite;
	}
	@keyframes blink {
		to {
			visibility: hidden;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.drive {
			animation: none;
		}
	}
</style>
