<script lang="ts">
	import { page } from '$app/state';
	import { app, go } from '$lib/app.svelte';
	import { takePhoto } from '$lib/native';
	import { plateLabel, type Outcome } from '$shared';
	import { ArrowLeft, Camera, X, Loader } from '@lucide/svelte';

	type Choice = Outcome | 'eskalasi';
	const OPTIONS: { v: Choice; l: string; d: string }[] = [
		{ v: 'dipindahkan', l: 'Sudah dipindahkan', d: 'Pengendara memindahkan kendaraan' },
		{ v: 'teguran', l: 'Teguran', d: 'Teguran lisan / tertulis di lokasi' },
		{ v: 'sanksi', l: 'Sanksi', d: 'Sanksi sesuai perda (tilang / derek)' },
		{ v: 'eskalasi', l: 'Eskalasi', d: 'Diteruskan ke Pimpinan Security' }
	];
	const REASONS = ['Pengendara tidak kooperatif', 'Butuh derek', 'Kendaraan ditinggal lama', 'Potensi gangguan keamanan'];

	const s = $derived(app.state);
	const c = $derived(s?.cases.find((x) => x.id === page.params.id));
	const init = (page.params.pilih as Choice) ?? 'dipindahkan';
	let choice = $state<Choice>(OPTIONS.some((o) => o.v === init) ? init : 'dipindahkan');
	let note = $state('');
	let reason = $state(REASONS[0]);
	let photo = $state<string | null>(null);
	let busy = $state(false);

	async function snap() {
		try {
			photo = (await takePhoto()) ?? photo;
		} catch {
			app.flash('Kamera dibatalkan');
		}
	}
	async function submit() {
		if (!c || !app.officerId || busy) return;
		busy = true;
		const ok =
			choice === 'eskalasi'
				? await app.act({ type: 'escalate', id: c.id, officerId: app.officerId, reason: note.trim() ? `${reason} — ${note.trim()}` : reason, photo: photo ?? undefined }, 'Eskalasi terkirim ke Pimpinan Security')
				: await app.act({ type: 'resolve', id: c.id, officerId: app.officerId, outcome: choice, note: note.trim() || undefined, photo: photo ?? undefined }, `Kasus #${c.id} ditutup`);
		busy = false;
		if (ok) go('/tugas', { replaceState: true });
	}
</script>

<header class="sticky top-0 z-20 flex items-center gap-2 bg-ink-900 px-3 pt-[calc(10px+env(safe-area-inset-top))] pb-3 text-white">
	<button class="rounded-full p-2 active:bg-ink-800" onclick={() => window.history.back()} aria-label="Kembali"><ArrowLeft class="size-5" /></button>
	<div>
		<div class="text-[15px] font-semibold">Hasil tindakan</div>
		{#if c}<div class="plate text-xs text-ink-300">{plateLabel(c.plate)} · {c.cameraId}</div>{/if}
	</div>
</header>

{#if !c}
	<p class="p-8 text-center text-sm text-ink-500">Kasus tidak ditemukan.</p>
{:else if c.status !== 'dikirim'}
	<div class="p-6 text-center text-sm text-ink-600">Kasus ini sudah diproses ({c.status}).<button class="btn-primary mt-4 w-full" onclick={() => go('/tugas')}>Kembali ke daftar</button></div>
{:else}
	<div class="space-y-3 p-4">
		<fieldset class="space-y-2">
			<legend class="sr-only">Hasil tindakan</legend>
			{#each OPTIONS as o (o.v)}
				<label class="flex cursor-pointer items-center gap-3 rounded-2xl border bg-white p-3.5 {choice === o.v ? 'border-ink-900 ring-1 ring-ink-900' : 'border-ink-200'}">
					<input type="radio" name="hasil" value={o.v} bind:group={choice} class="size-4.5 accent-ink-900" />
					<span>
						<span class="block font-semibold">{o.l}</span>
						<span class="block text-xs text-ink-500">{o.d}</span>
					</span>
				</label>
			{/each}
		</fieldset>

		{#if choice === 'eskalasi'}
			<div class="rounded-2xl border border-ink-200 bg-white p-3.5">
				<div class="label">Alasan eskalasi</div>
				<div class="flex flex-wrap gap-1.5">
					{#each REASONS as r (r)}
						<button class="rounded-full border px-3 py-1.5 text-[13px] {reason === r ? 'border-ink-900 bg-ink-900 text-white' : 'border-ink-300 bg-white'}" onclick={() => (reason = r)}>{r}</button>
					{/each}
				</div>
			</div>
		{/if}

		<div class="rounded-2xl border border-dashed border-ink-300 bg-white p-3.5">
			<label class="label" for="note">Catatan</label>
			<textarea id="note" rows="2" class="field" bind:value={note} placeholder="Catatan singkat untuk audit trail…"></textarea>
			<div class="mt-3 flex items-center gap-3">
				{#if photo}
					<div class="relative">
						<img src={photo} alt="Foto bukti lapangan" class="h-20 w-28 rounded-lg object-cover" />
						<button class="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full bg-ink-900 text-white" onclick={() => (photo = null)} aria-label="Hapus foto"><X class="size-3.5" /></button>
					</div>
				{/if}
				<button class="btn-ghost bg-ink-100" onclick={snap}><Camera class="size-4.5" />{photo ? 'Ganti foto' : 'Ambil foto bukti'}</button>
			</div>
		</div>

		<button class="btn-primary w-full py-3.5 text-[15px]" disabled={busy} onclick={submit}>
			{#if busy}<Loader class="size-4 animate-spin" />{/if}
			{choice === 'eskalasi' ? 'Kirim eskalasi' : 'Simpan & tutup kasus'}
		</button>
		<p class="text-center text-[11.5px] text-ink-500">Hasil tindakan menutup kasus di audit trail. Eskalasi langsung masuk ke Pimpinan Security.</p>
	</div>
{/if}
