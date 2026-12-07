<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { canEditTariff, fmtDateLong, fmtMonth, fmtNum, fmtRupiah, padEstimate, startOfDay, type Tariff, type TariffItem } from '$shared';
	import Guard from '$lib/components/ui/Guard.svelte';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Panel from '$lib/components/ui/Panel.svelte';
	import Pill from '$lib/components/ui/Pill.svelte';
	import HBarChart from '$lib/components/charts/HBarChart.svelte';
	import { Pencil, Save, X, Info } from '@lucide/svelte';

	const s = $derived(app.state!);
	const editable = $derived(canEditTariff(app.role));
	let editing = $state(false);
	let draft = $state<Omit<Tariff, 'updatedBy'> | null>(null);
	let period = $state<'bulan' | '30'>('bulan');

	const range = $derived.by(() => {
		if (!app.state) return { from: 0, to: 0 };
		const end = startOfDay(s.now) + 86400000;
		const now = new Date(s.now);
		return period === '30' ? { from: end - 30 * 86400000, to: end } : { from: new Date(now.getFullYear(), now.getMonth(), 1).getTime(), to: end };
	});
	const est = $derived(app.state ? padEstimate(app.state, range.from, range.to) : null);
	const preview = $derived(app.state && draft ? padEstimate({ ...app.state, tariff: { ...draft, updatedBy: '' } }, range.from, range.to) : null);

	function startEdit() {
		draft = { motor: { ...s.tariff.motor }, mobil: { ...s.tariff.mobil }, effectiveSince: s.tariff.effectiveSince };
		editing = true;
	}
	async function save() {
		if (!draft) return;
		if (await app.act({ type: 'tariff-save', by: app.roleDef.actor, tariff: $state.snapshot(draft) }, 'Skema tarif disimpan, estimasi PAD diperbarui')) editing = false;
	}
	const units: TariffItem['unit'][] = ['per masuk', 'per jam'];
</script>

<Guard screen="tarif">
	<PageHeader title="Skema Tarif & Estimasi PAD" subtitle="Estimasi PAD yang hilang dihitung dari pelanggaran terverifikasi dan skema tarif yang ditetapkan Dishub.">
		<Pill tone="outline">Akses ubah: Dishub</Pill>
		<select class="field w-auto py-1.5" bind:value={period} aria-label="Periode">
			<option value="bulan">Periode: {fmtMonth(s.now)}</option><option value="30">Periode: 30 hari</option>
		</select>
	</PageHeader>

	<div class="grid gap-4 xl:grid-cols-[1fr_1.15fr]">
		<div class="flex flex-col gap-4">
			<Panel title="Skema tarif" step={1}>
				<table class="w-full overflow-hidden rounded-lg text-sm">
					<thead class="bg-ink-200/70 text-left text-xs text-ink-600"><tr><th class="px-3 py-2 font-medium">Jenis</th><th class="px-3 font-medium">Tarif</th><th class="px-3 font-medium">Satuan</th></tr></thead>
					<tbody class="bg-white">
						{#each ['motor', 'mobil'] as const as k (k)}
							<tr class="border-t border-ink-200">
								<td class="px-3 py-2.5 capitalize">{k}</td>
								{#if editing && draft}
									<td class="px-3"><div class="flex items-center gap-1">Rp<input type="number" min="0" step="500" class="field tabular py-1" bind:value={draft[k].rate} /></div></td>
									<td class="px-3"><select class="field py-1" bind:value={draft[k].unit}>{#each units as u (u)}<option value={u}>{u}</option>{/each}</select></td>
								{:else}
									<td class="tabular px-3 font-semibold">{fmtRupiah(s.tariff[k].rate)}</td>
									<td class="px-3">{s.tariff[k].unit}</td>
								{/if}
							</tr>
						{/each}
					</tbody>
				</table>
				{#if editing && draft}
					<div class="mt-3 flex items-end gap-2">
						<div><label class="label" for="since">Berlaku sejak</label><input id="since" type="date" class="field" bind:value={draft.effectiveSince} /></div>
						<button class="btn-ghost ml-auto" onclick={() => (editing = false)}><X class="size-4" />Batal</button>
						<button class="btn-primary" onclick={save}><Save class="size-4" />Simpan skema</button>
					</div>
				{:else}
					<div class="mt-3 flex items-center text-sm text-ink-600">
						Berlaku sejak {fmtDateLong(s.tariff.effectiveSince)} · {s.tariff.updatedBy}
						{#if editable}<button class="btn-outline ml-auto py-1.5" onclick={startEdit}><Pencil class="size-3.5" />Ubah skema</button>{/if}
					</div>
					{#if !editable}<p class="mt-2 flex items-center gap-1.5 text-xs text-ink-500"><Info class="size-3.5" />Hanya Dishub yang dapat mengubah skema tarif.</p>{/if}
				{/if}
				<p class="mt-3 text-[11px] text-ink-500">Nilai tarif awal adalah contoh. Tarif resmi ditetapkan bersama Dishub saat pilot.</p>
			</Panel>

			<Panel title="Aturan estimasi" step={2}>
				<p class="text-sm">Setiap <b>pelanggaran terverifikasi</b> × tarif sesuai jenis kendaraan dan durasi.</p>
				<ul class="mt-2 space-y-1 text-[13px] text-ink-700">
					<li>• Tarif <i>per masuk</i>: satu kali tarif per pelanggaran.</li>
					<li>• Tarif <i>per jam</i>: tarif × jumlah jam (dibulatkan ke atas, minimal 1 jam).</li>
					<li>• Kasus <b>ditolak operator</b> dan <b>confidence rendah</b> tidak dihitung, sehingga estimasi bisa dipertanggungjawabkan.</li>
				</ul>
			</Panel>
		</div>

		<Panel title="Estimasi periode ini" step={3}>
			<div class="grid grid-cols-2 gap-3">
				<div class="rounded-lg bg-white p-3">
					<div class="text-xs text-ink-600">Estimasi PAD hilang</div>
					<div class="font-display tabular text-2xl font-semibold text-amber-600">{fmtRupiah(est?.total ?? 0)}</div>
					{#if preview}<div class="tabular mt-0.5 text-xs text-ink-600">dengan tarif baru: <b>{fmtRupiah(preview.total)}</b></div>{/if}
				</div>
				<div class="rounded-lg bg-white p-3">
					<div class="text-xs text-ink-600">Pelanggaran dihitung</div>
					<div class="font-display tabular text-2xl font-semibold">{fmtNum(est?.count ?? 0)}</div>
				</div>
			</div>
			{#if est}
				<table class="mt-3 w-full text-[13px]">
					<tbody>
						{#each ['motor', 'mobil'] as const as k (k)}
							<tr class="border-b border-ink-100"><td class="py-1.5 capitalize">{k}</td><td class="tabular text-right">{fmtNum(est.perType[k].n)} kasus</td><td class="tabular w-32 text-right font-semibold">{fmtRupiah(est.perType[k].rp)}</td></tr>
						{/each}
					</tbody>
				</table>
				<h3 class="mt-4 mb-2 text-[13px] font-semibold">Estimasi per kamera</h3>
				<HBarChart data={est.perCamera.slice(0, 8).map(([id, rp]) => ({ label: id, value: rp }))} format={fmtRupiah} />
			{/if}
		</Panel>
	</div>
</Guard>
