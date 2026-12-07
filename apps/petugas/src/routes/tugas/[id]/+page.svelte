<script lang="ts">
	import { page } from '$app/state';
	import { app, href, go } from '$lib/app.svelte';
	import { caseDurationMin, fmtDate, fmtTime, plateCases, plateLabel, repeatCount, STATUS_LABEL } from '$shared';
	import CameraFeed from '$sharedui/CameraFeed.svelte';
	import SiteMap from '$sharedui/SiteMap.svelte';
	import { ArrowLeft, MapPin, Footprints, History, ChevronDown, Truck, MessageSquareWarning, Gavel, Siren } from '@lucide/svelte';

	const s = $derived(app.state);
	const c = $derived(s?.cases.find((x) => x.id === page.params.id));
	const cam = $derived(c && s ? s.cameras.find((x) => x.id === c.cameraId) : null);
	const zone = $derived(c && s ? (s.zones.find((z) => z.id === c.zoneId) ?? null) : null);
	const rep = $derived(c && s ? repeatCount(s, c.plate) : 0);
	const prior = $derived(c?.plate && s ? plateCases(s, c.plate).filter((x) => x.id !== c.id).slice(0, 5) : []);
	let showHistory = $state(false);
	let showMap = $state(true);
	const lastTrail = $derived(c?.trail.filter((p) => p.label !== 'Kembali ke kendaraan').at(-1));

	// buka notifikasi = petugas menerima tugas (tercatat di audit trail)
	let acked = '';
	$effect(() => {
		if (c && c.status === 'dikirim' && !c.acknowledgedAt && app.officerId && acked !== c.id) {
			acked = c.id;
			app.act({ type: 'acknowledge', id: c.id, officerId: app.officerId });
		}
	});
	const done = $derived(c && c.status !== 'dikirim');
</script>

<header class="sticky top-0 z-20 flex items-center gap-2 bg-ink-900 px-3 pt-[calc(10px+env(safe-area-inset-top))] pb-3 text-white">
	<button class="rounded-full p-2 active:bg-ink-800" onclick={() => (window.history.length > 1 ? window.history.back() : go('/tugas'))} aria-label="Kembali"><ArrowLeft class="size-5" /></button>
	<div>
		<div class="text-[15px] font-semibold">Detail & tindakan</div>
		{#if c}<div class="text-xs text-ink-300">Kasus #{c.id} · {cam?.id} · {zone?.name}</div>{/if}
	</div>
</header>

{#if !c || !cam || !s}
	<p class="p-8 text-center text-sm text-ink-500">Kasus tidak ditemukan.</p>
{:else}
	<div class="space-y-3 p-4">
		<figure class="overflow-hidden rounded-2xl bg-ink-900">
			<div class="aspect-video"><CameraFeed camera={cam} {zone} cases={[c]} now={c.closedAt ?? s.now} highlightId={c.id} /></div>
			<figcaption class="tabular flex items-center px-3.5 py-2 text-xs text-ink-200">
				Foto bukti · masuk {fmtTime(c.detectedAt)}<span class="ml-auto font-semibold text-amber-400">{caseDurationMin(c, s.now)} mnt · ambang {c.thresholdMin} mnt</span>
			</figcaption>
		</figure>

		<section class="rounded-2xl border border-ink-200 bg-white p-4">
			<div class="text-xs text-ink-500">Plat · riwayat</div>
			<div class="flex items-center">
				<span class="plate text-xl">{plateLabel(c.plate)}</span>
				{#if rep >= 2}<span class="ml-auto rounded-full bg-amber-500 px-2.5 py-0.5 text-sm font-bold text-ink-950">{rep}×</span>{:else if c.plate}<span class="ml-auto text-xs text-ink-500">{rep}× / 30 hari</span>{/if}
			</div>
			<div class="text-xs text-ink-500">{c.vehicleType === 'motor' ? 'Sepeda motor' : 'Mobil'} · {c.vehicleColor}</div>
			{#if prior.length}
				<button class="mt-2 flex items-center gap-1 text-[13px] font-medium text-ink-700" onclick={() => (showHistory = !showHistory)}>
					<History class="size-3.5" />Riwayat pelanggaran sebelumnya<ChevronDown class="size-3.5 transition {showHistory ? 'rotate-180' : ''}" />
				</button>
				{#if showHistory}
					<ul class="mt-2 divide-y divide-ink-100 text-[13px]">
						{#each prior as h (h.id)}
							<li class="flex py-1.5"><span class="tabular w-24 text-ink-600">{fmtDate(h.detectedAt)} {fmtTime(h.detectedAt)}</span><span>{h.cameraId}</span><span class="ml-auto capitalize">{h.outcome ?? STATUS_LABEL[h.status].toLowerCase()}</span></li>
						{/each}
					</ul>
				{/if}
			{/if}
		</section>

		<section class="rounded-2xl border border-ink-200 bg-white p-4">
			<div class="flex items-start gap-3">
				<MapPin class="mt-0.5 size-4.5 shrink-0 text-ink-500" />
				<div><div class="text-xs text-ink-500">Lokasi kendaraan</div><div class="font-semibold">{cam.id} · {cam.location}</div></div>
			</div>
			<div class="mt-3 flex items-start gap-3">
				<Footprints class="mt-0.5 size-4.5 shrink-0 text-amber-600" />
				<div class="flex-1">
					<div class="text-xs text-ink-500">Arah pengendara</div>
					<div class="text-[17px] font-semibold">{#if c.destination && lastTrail}→ {c.destination}, {fmtTime(lastTrail.at)}{:else}<span class="text-sm font-normal text-ink-500">Belum terlacak</span>{/if}</div>
				</div>
				{#if c.trail.length}<button class="text-xs font-medium text-ink-700 underline" onclick={() => (showMap = !showMap)}>{showMap ? 'Sembunyikan' : 'Denah'}</button>{/if}
			</div>
			{#if showMap && c.trail.length}
				<div class="-mx-1 mt-2"><SiteMap cameras={s.cameras} trail={c.trail} highlightDest={c.destination} /></div>
			{/if}
		</section>

		{#if done}
			<section class="rounded-2xl bg-ink-100 p-4 text-sm">
				<div class="font-semibold">Status: {STATUS_LABEL[c.status]}{c.outcome ? ` · ${c.outcome}` : ''}</div>
				{#if c.escalation}<div class="mt-1 text-ink-600">Eskalasi: {c.escalation.reason} ({c.escalation.status}){c.escalation.note ? ` — ${c.escalation.note}` : ''}</div>{/if}
				{#if c.note}<div class="mt-1 text-ink-600">Catatan: {c.note}</div>{/if}
			</section>
		{:else}
			<section class="grid grid-cols-2 gap-2.5 pt-1">
				<a class="btn-outline py-3.5 text-[15px]" href={href(`/tugas/${c.id}/hasil/teguran`)}><MessageSquareWarning class="size-4.5" />Teguran</a>
				<a class="btn-primary py-3.5 text-[15px]" href={href(`/tugas/${c.id}/hasil/sanksi`)}><Gavel class="size-4.5" />Sanksi</a>
				<a class="btn-outline col-span-2 py-3.5 text-[15px]" href={href(`/tugas/${c.id}/hasil/eskalasi`)}><Siren class="size-4.5" />Eskalasi</a>
				<a class="btn-ghost col-span-2 py-3 text-[14px]" href={href(`/tugas/${c.id}/hasil/dipindahkan`)}><Truck class="size-4.5" />Kendaraan sudah dipindahkan</a>
			</section>
		{/if}
	</div>
{/if}
