<script lang="ts">
	import { app, href } from '$lib/app.svelte';
	import {
		caseDurationMin, casesBetween, fmtMonth, fmtNum, fmtRupiah, hourlyCounts, isVerified, padEstimate, recommendations, repeatOffenders, startOfDay, weeklyTrend
	} from '$shared';
	import Guard from '$lib/components/ui/Guard.svelte';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Panel from '$lib/components/ui/Panel.svelte';
	import Kpi from '$lib/components/ui/Kpi.svelte';
	import Pill from '$lib/components/ui/Pill.svelte';
	import BarChart from '$lib/components/charts/BarChart.svelte';
	import LineChart from '$lib/components/charts/LineChart.svelte';
	import { Wallet, BadgeCheck, Repeat, Timer, ArrowRight, Lightbulb } from '@lucide/svelte';

	const s = $derived(app.state!);
	let period = $state<'bulan' | '30' | 'lalu'>('30');
	const range = $derived.by(() => {
		if (!app.state) return { from: 0, to: 0, label: '' };
		const now = new Date(s.now);
		const end = startOfDay(s.now) + 86400000;
		if (period === '30') return { from: end - 30 * 86400000, to: end, label: '30 hari terakhir' };
		const first = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
		if (period === 'lalu') {
			const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
			return { from: prev.getTime(), to: first, label: fmtMonth(prev.toISOString()) };
		}
		return { from: first, to: end, label: fmtMonth(s.now) };
	});
	const verified = $derived(app.state ? casesBetween(app.state, range.from, range.to).filter(isVerified) : []);
	const pad = $derived(app.state ? padEstimate(app.state, range.from, range.to) : null);
	const repeaters = $derived(app.state ? repeatOffenders(app.state, range.from, range.to) : []);
	const hourly = $derived(hourlyCounts(verified));
	const peaks = $derived([...hourly].sort((a, b) => b.n - a.n).slice(0, 2).map((h) => hourly.indexOf(h)));
	const trend = $derived(app.state ? weeklyTrend(app.state) : []);
	const recs = $derived(app.state ? recommendations(app.state, range.from, range.to) : []);
	const avgDur = $derived(verified.length ? Math.round(verified.reduce((a, c) => a + caseDurationMin(c, s.now), 0) / verified.length) : 0);
	const instansi = $derived(app.role === 'dishub' ? 'Dishub' : 'Stasiun');
</script>

<Guard screen="eksekutif">
	<PageHeader title="Dashboard Eksekutif" subtitle="Pola pelanggaran, potensi PAD yang hilang, dan rekomendasi kebijakan untuk Kepala Stasiun dan Kepala Dinas.">
		<Pill tone="outline">Instansi: {instansi}</Pill>
		<select class="field w-auto py-1.5" bind:value={period} aria-label="Periode">
			<option value="bulan">Periode: bulan ini</option><option value="30">Periode: 30 hari</option><option value="lalu">Periode: bulan lalu</option>
		</select>
	</PageHeader>

	<div class="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
		<Kpi label="Estimasi PAD hilang" value={fmtRupiah(pad?.total ?? 0)} hint={range.label} tone="amber">{#snippet icon()}<Wallet class="size-4" />{/snippet}</Kpi>
		<Kpi label="Pelanggaran terverifikasi" value={fmtNum(verified.length)} hint="ditolak operator tidak dihitung">{#snippet icon()}<BadgeCheck class="size-4" />{/snippet}</Kpi>
		<Kpi label="Pelanggar berulang" value={fmtNum(repeaters.length)} hint="plat ≥ 2 kali pada periode">{#snippet icon()}<Repeat class="size-4" />{/snippet}</Kpi>
		<Kpi label="Rata-rata durasi parkir liar" value="{avgDur} mnt" hint="dari masuk zona hingga ditindak">{#snippet icon()}<Timer class="size-4" />{/snippet}</Kpi>
	</div>

	<div class="grid gap-4 xl:grid-cols-3">
		<Panel title="Pola per jam: padat dan kosong">
			<BarChart data={hourly.map((h) => ({ label: String(h.hour).padStart(2, '0'), value: h.n, tick: h.hour % 3 === 0 }))} highlight={peaks} height={220} ariaLabel="Pelanggaran per jam" unit=" pelanggaran" />
			<p class="mt-2 text-xs text-ink-600"><span class="mr-1 inline-block size-2.5 rounded-sm bg-amber-500 align-middle"></span>Dua jam terpadat — prioritas penempatan petugas.</p>
		</Panel>
		<Panel title="Tren mingguan">
			<LineChart
				labels={trend.map((t) => t.label)}
				series={[
					{ name: 'Terverifikasi', values: trend.map((t) => t.verified), color: '#2F5597' },
					{ name: 'Berulang', values: trend.map((t) => t.repeat), color: '#D08A1E', dashed: true }
				]}
				height={220}
				ariaLabel="Tren mingguan pelanggaran terverifikasi dan berulang"
			/>
		</Panel>
		<Panel title="Rekomendasi">
			{#snippet actions()}<Lightbulb class="size-4 text-amber-600" />{/snippet}
			<ul class="space-y-2.5">
				{#each recs as r (r.title)}
					<li class="rounded-lg border border-ink-200 bg-white p-3">
						<div class="flex items-center gap-2 text-sm font-semibold">{r.title}<Pill size="xs" tone="muted" class="ml-auto">{r.target}</Pill></div>
						<p class="mt-1 text-[13px] text-ink-600">{r.body}</p>
					</li>
				{/each}
			</ul>
			<div class="mt-3 flex flex-wrap gap-2">
				<a class="inline-flex items-center gap-1 rounded-full bg-ink-200/70 px-3 py-1 text-xs font-medium hover:bg-ink-200" href={href('/tarif')}>Skema tarif<ArrowRight class="size-3" /></a>
				<a class="inline-flex items-center gap-1 rounded-full bg-ink-200/70 px-3 py-1 text-xs font-medium hover:bg-ink-200" href={href('/pergerakan')}>Tujuan pengendara<ArrowRight class="size-3" /></a>
			</div>
		</Panel>
	</div>
	<p class="mt-4 text-xs text-ink-500">Data simulasi untuk prototype. Pada pilot, angka dihitung dari pelanggaran terverifikasi di CCTV stasiun dengan parameter yang ditetapkan bersama Dishub.</p>
</Guard>
