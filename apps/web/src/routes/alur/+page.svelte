<script lang="ts">
	import { app, href } from '$lib/app.svelte';
	import { fmtTimeSec, isVerified, repeatCount, ROLES, todayCases } from '$shared';
	import Guard from '$lib/components/ui/Guard.svelte';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Panel from '$lib/components/ui/Panel.svelte';
	import { ChevronRight, Database, BrainCircuit, Network, AppWindow, ShieldCheck } from '@lucide/svelte';

	const s = $derived(app.state!);
	const today = $derived(app.state ? todayCases(app.state) : []);
	const lvl = (l: string) => today.filter((c) => c.level === l).length;
	const stages = $derived(
		app.state
			? [
					{ n: 1, k: 'Data', t: 'Data Hub', icon: Database, rows: [
						['Kamera online', `${s.cameras.filter((c) => c.status === 'online').length}/${s.cameras.length}`],
						['Zona aktif', `${s.zones.filter((z) => z.active).length}`],
						['Petugas bertugas', `${s.officers.filter((o) => o.onDuty).length}`]
					] },
					{ n: 2, k: 'Intelligence', t: 'Models', icon: BrainCircuit, rows: [
						['Kendaraan dipantau', `${s.tracked.length}`],
						['Lewat ambang hari ini', `${today.length}`],
						['Plat terbaca', `${today.length ? Math.round((today.filter((c) => c.plate).length / today.length) * 100) : 0}%`]
					] },
					{ n: 3, k: 'Decision', t: 'Ontology + aturan', icon: Network, rows: [
						['Confidence tinggi', `${lvl('tinggi')}`],
						['Confidence menengah', `${lvl('menengah')}`],
						['Cocok riwayat (berulang)', `${today.filter((c) => repeatCount(s, c.plate) >= 2).length}`]
					] },
					{ n: 4, k: 'Action', t: 'App Studio', icon: AppWindow, rows: [
						['Ke petugas', `${today.filter(isVerified).length}`],
						['Antrean operator', `${today.filter((c) => c.status === 'validasi').length}`],
						['Dicatat (rendah)', `${today.filter((c) => c.status === 'dicatat').length}`]
					] },
					{ n: 5, k: 'Governance', t: 'Governance + Access', icon: ShieldCheck, rows: [
						['Peristiwa audit hari ini', `${today.reduce((a, c) => a + c.events.length, 0)}`],
						['Retensi plat & jejak', `${s.retentionDays} hari`],
						['Peran terdaftar', `${ROLES.length + 1}`]
					] }
				]
			: []
	);
	const feed = $derived(
		today
			.flatMap((c) => c.events.map((e) => ({ ...e, id: c.id })))
			.filter((e) => e.at <= s.now)
			.sort((a, b) => b.at.localeCompare(a.at))
			.slice(0, 14)
	);
</script>

<Guard screen="alur">
	<PageHeader title="Alur kerja sistem" subtitle="Setiap kendaraan diproses dalam lima tahap, dari stream CCTV hingga jejak audit. Angka diperbarui langsung." />

	<div class="grid gap-3 lg:grid-cols-5">
		{#each stages as st, i (st.n)}
			<div class="relative rounded-xl border p-4 {st.n === 5 ? 'border-ink-900 bg-ink-900 text-white' : 'border-ink-200 bg-panel'}">
				<div class="text-[11px] font-bold tracking-wider text-amber-600 uppercase {st.n === 5 ? 'text-amber-400' : ''}">{st.n} · {st.k}</div>
				<div class="mt-1 flex items-center gap-2 font-display text-lg font-semibold"><st.icon class="size-4.5" />{st.t}</div>
				<dl class="mt-3 space-y-1.5 text-[13px]">
					{#each st.rows as [l, v] (l)}
						<div class="flex"><dt class={st.n === 5 ? 'text-ink-300' : 'text-ink-600'}>{l}</dt><dd class="tabular ml-auto font-semibold">{v}</dd></div>
					{/each}
				</dl>
				{#if i < stages.length - 1}<ChevronRight class="absolute top-1/2 -right-3 z-10 hidden size-5 -translate-y-1/2 text-amber-600 lg:block" />{/if}
			</div>
		{/each}
	</div>

	<div class="mt-3 rounded-xl bg-ink-900 px-5 py-3 text-sm text-white">
		<b class="text-amber-400">AI mendeteksi dan memprioritaskan.</b> Operator memvalidasi, petugas menindak, dan kewenangan tetap pada pejabat yang berwenang.
	</div>

	<Panel title="Aliran peristiwa langsung" class="mt-4">
		<ul class="divide-y divide-ink-100">
			{#each feed as e, i (i)}
				<li class="flex gap-3 py-2 text-sm">
					<span class="tabular w-16 shrink-0 text-ink-500">{fmtTimeSec(e.at)}</span>
					<span class="w-36 shrink-0 font-semibold {e.actorType === 'sistem' ? 'text-ink-600' : 'text-amber-600'}">{e.actor}</span>
					<span class="min-w-0 flex-1 text-ink-800">{e.text}</span>
					<a class="text-xs text-ink-500 underline" href={href(`/audit/${e.id}`)}>#{e.id}</a>
				</li>
			{/each}
		</ul>
	</Panel>
</Guard>
