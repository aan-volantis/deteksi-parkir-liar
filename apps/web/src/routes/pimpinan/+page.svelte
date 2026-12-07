<script lang="ts">
	import { app, href } from '$lib/app.svelte';
	import {
		caseDurationMin, casesBetween, ESC_LABEL, fmtAgo, fmtTime, heatmap, HOUR_BLOCKS, isVerified, plateLabel, repeatCount, startOfDay,
		type Outcome, type ViolationCase
	} from '$shared';
	import Guard from '$lib/components/ui/Guard.svelte';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Panel from '$lib/components/ui/Panel.svelte';
	import Kpi from '$lib/components/ui/Kpi.svelte';
	import Pill from '$lib/components/ui/Pill.svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import Segmented from '$lib/components/ui/Segmented.svelte';
	import Heatmap from '$lib/components/charts/Heatmap.svelte';
	import { Siren, BadgeCheck, Repeat, UsersRound, FileClock } from '@lucide/svelte';

	const s = $derived(app.state!);
	let period = $state<'1' | '7' | '30'>('1');
	const day0 = $derived(app.state ? startOfDay(s.now) : 0);
	const from = $derived(day0 - (Number(period) - 1) * 86400000);
	const to = $derived(day0 + 86400000);
	const periodCases = $derived(app.state ? casesBetween(app.state, from, to) : []);
	const verified = $derived(periodCases.filter(isVerified));
	const escalations = $derived(
		app.state
			? s.cases
					.filter((c) => c.escalation && (c.escalation.status !== 'selesai' || new Date(c.detectedAt).getTime() >= from))
					.sort((a, b) => (b.escalation!.openedAt).localeCompare(a.escalation!.openedAt))
			: []
	);
	const openEsc = $derived(escalations.filter((c) => c.escalation!.status !== 'selesai'));
	const repeaters = $derived(new Set(verified.filter((c) => c.plate && repeatCount(s, c.plate) >= 2).map((c) => c.plate)).size);
	const field = $derived(app.state ? s.cases.filter((c) => c.status === 'dikirim').sort((a, b) => a.sentAt!.localeCompare(b.sentAt!)) : []);
	const heat = $derived(app.state ? heatmap(app.state, from, to).slice(0, 6) : []);
	const officerName = (id: string | null) => s.officers.find((o) => o.id === id)?.code ?? '—';

	// --- tangani eskalasi ---
	let handling = $state<ViolationCase | null>(null);
	let open = $state(false);
	let note = $state('');
	let outcome = $state<Outcome>('sanksi');
	function handle(c: ViolationCase) {
		handling = c;
		note = '';
		outcome = 'sanksi';
		open = true;
	}
	async function submit(status: 'ditangani' | 'selesai') {
		if (!handling) return;
		if (await app.act({ type: 'escalation-update', id: handling.id, by: app.roleDef.actor, status, note: note.trim() || undefined, outcome }, `Eskalasi #${handling.id} ${status}`)) open = false;
	}
	async function reassign(c: ViolationCase, officerId: string) {
		await app.act({ type: 'reassign', id: c.id, by: app.roleDef.actor, officerId }, `#${c.id} dialihkan`);
	}
</script>

<Guard screen="pimpinan">
	<PageHeader title="Dashboard Pimpinan Security" subtitle="Pantau eskalasi dan titik rawan untuk mengarahkan petugas.">
		<Segmented bind:value={period} options={[{ value: '1', label: 'Hari ini' }, { value: '7', label: '7 hari' }, { value: '30', label: '30 hari' }]} />
		<Pill tone="outline">Semua kamera</Pill>
	</PageHeader>

	<div class="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
		<Kpi label="Eskalasi terbuka" value={String(openEsc.length)} tone={openEsc.length ? 'bad' : 'default'}>{#snippet icon()}<Siren class="size-4" />{/snippet}</Kpi>
		<Kpi label="Pelanggaran terverifikasi" value={String(verified.length)} hint="otomatis + divalidasi operator">{#snippet icon()}<BadgeCheck class="size-4" />{/snippet}</Kpi>
		<Kpi label="Pelanggar berulang" value={String(repeaters)} hint="≥ 2 kali dalam 30 hari" tone="amber">{#snippet icon()}<Repeat class="size-4" />{/snippet}</Kpi>
		<Kpi label="Petugas bertugas" value={`${s.officers.filter((o) => o.onDuty).length}/${s.officers.length}`} hint="{field.length} kasus di lapangan">{#snippet icon()}<UsersRound class="size-4" />{/snippet}</Kpi>
	</div>

	<div class="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
		<Panel title="Antrean eskalasi">
			<div class="overflow-x-auto">
				<table class="w-full text-sm">
					<thead class="text-left text-xs text-ink-500">
						<tr class="border-b border-ink-200"><th class="py-2 pr-3 font-medium">Waktu</th><th class="pr-3 font-medium">Kamera</th><th class="pr-3 font-medium">Plat</th><th class="pr-3 font-medium">Petugas</th><th class="pr-3 font-medium">Alasan</th><th class="pr-3 font-medium">Status</th><th></th></tr>
					</thead>
					<tbody>
						{#each escalations as c (c.id)}
							{@const e = c.escalation!}
							<tr class="border-b border-ink-100 align-middle">
								<td class="tabular py-2.5 pr-3">{fmtTime(e.openedAt)}</td>
								<td class="pr-3">{c.cameraId}</td>
								<td class="plate pr-3 whitespace-nowrap">{plateLabel(c.plate)}</td>
								<td class="pr-3 whitespace-nowrap">{officerName(c.officerId)}</td>
								<td class="pr-3 text-ink-600">{e.reason}</td>
								<td class="pr-3"><Pill size="xs" tone={e.status === 'menunggu' ? 'bad' : e.status === 'ditangani' ? 'amber' : 'good'}>{ESC_LABEL[e.status]}</Pill></td>
								<td class="text-right whitespace-nowrap">
									{#if e.status !== 'selesai'}<button class="{e.status === 'menunggu' ? 'btn-primary' : 'btn-outline'} px-2.5 py-1 text-xs" onclick={() => handle(c)}>{e.status === 'menunggu' ? 'Tangani' : 'Selesaikan'}</button>{/if}
									<a class="btn-ghost px-2 py-1 text-xs" href={href(`/audit/${c.id}`)} aria-label="Audit"><FileClock class="size-3.5" /></a>
								</td>
							</tr>
						{:else}
							<tr><td colspan="7" class="py-8 text-center text-ink-500">Tidak ada eskalasi pada periode ini.</td></tr>
						{/each}
					</tbody>
				</table>
			</div>
		</Panel>

		<Panel title="Titik & jam rawan">
			{#snippet actions()}<span class="text-[11px] text-ink-500">pelanggaran terverifikasi</span>{/snippet}
			{#if heat.length}
				<Heatmap rows={heat.map((h) => ({ label: `Kamera ${h.cameraId.slice(1)}`, cells: h.cells }))} cols={HOUR_BLOCKS.map((h) => String(h).padStart(2, '0'))} />
			{:else}<p class="py-8 text-center text-sm text-ink-500">Belum ada data.</p>{/if}
		</Panel>

		<Panel title="Kasus di lapangan (dikirim ke petugas)">
			<ul class="divide-y divide-ink-100">
				{#each field as c (c.id)}
					<li class="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-sm">
						<span class="tabular w-12 text-ink-500">{fmtTime(c.sentAt!)}</span>
						<span class="w-10 font-semibold">{c.cameraId}</span>
						<span class="plate">{plateLabel(c.plate)}</span>
						<span class="text-xs text-ink-500">{caseDurationMin(c, s.now)} mnt</span>
						<span class="ml-auto">
							{#if c.acknowledgedAt}<Pill size="xs" tone="good">dibuka {fmtAgo(c.acknowledgedAt, s.now)}</Pill>{:else}<Pill size="xs" tone="amber">belum dibuka · {fmtAgo(c.sentAt!, s.now)}</Pill>{/if}
						</span>
						<select class="field w-auto py-1 text-xs" value={c.officerId} onchange={(e) => reassign(c, e.currentTarget.value)} aria-label="Arahkan petugas">
							{#each s.officers as o (o.id)}<option value={o.id} disabled={!o.onDuty}>{o.code}{o.onDuty ? '' : ' (off)'}</option>{/each}
						</select>
					</li>
				{:else}
					<li class="py-6 text-center text-sm text-ink-500">Semua kasus sudah ditindak.</li>
				{/each}
			</ul>
		</Panel>

		<Panel title="Petugas">
			<ul class="space-y-2">
				{#each s.officers as o (o.id)}
					{@const load = s.cases.filter((c) => c.officerId === o.id && c.status === 'dikirim').length}
					{@const done = verified.filter((c) => c.officerId === o.id && c.status === 'ditutup').length}
					<li class="flex items-center gap-3 rounded-lg border border-ink-200 bg-white px-3 py-2.5 text-sm">
						<div class="grid size-8 place-items-center rounded-full bg-ink-900 text-xs font-bold text-amber-400">{o.code.slice(-1)}</div>
						<div class="min-w-0">
							<div class="font-semibold">{o.code} · {o.name}</div>
							<div class="text-xs text-ink-500">{o.area} · {load} aktif · {done} selesai</div>
						</div>
						<label class="ml-auto flex items-center gap-1.5 text-xs">
							<input type="checkbox" class="accent-ink-900" checked={o.onDuty} onchange={(e) => app.act({ type: 'officer-duty', officerId: o.id, onDuty: e.currentTarget.checked })} />Bertugas
						</label>
					</li>
				{/each}
			</ul>
		</Panel>
	</div>

	<Modal bind:open title="Tangani eskalasi #{handling?.id}">
		{#if handling}
			<div class="mb-3 rounded-lg bg-ink-100 p-3 text-sm">
				<div><span class="plate">{plateLabel(handling.plate)}</span> · {handling.cameraId} · {officerName(handling.officerId)}</div>
				<div class="text-ink-600">Alasan: {handling.escalation?.reason}</div>
			</div>
			<label class="label" for="note">Catatan / instruksi</label>
			<textarea id="note" class="field" rows="2" bind:value={note} placeholder="mis. Kerahkan tim tambahan, koordinasi dengan polisi"></textarea>
			<span class="label mt-3">Hasil akhir (bila diselesaikan)</span>
			<div class="flex gap-2">
				{#each ['dipindahkan', 'teguran', 'sanksi'] as const as o (o)}
					<button class="flex-1 rounded-lg border px-2 py-1.5 text-sm capitalize {outcome === o ? 'border-ink-900 bg-ink-900 text-white' : 'border-ink-300'}" onclick={() => (outcome = o)}>{o}</button>
				{/each}
			</div>
		{/if}
		{#snippet footer()}
			{#if handling?.escalation?.status === 'menunggu'}<button class="btn-outline" onclick={() => submit('ditangani')}>Tandai ditangani</button>{/if}
			<button class="btn-primary" onclick={() => submit('selesai')}>Selesaikan kasus</button>
		{/snippet}
	</Modal>
</Guard>
