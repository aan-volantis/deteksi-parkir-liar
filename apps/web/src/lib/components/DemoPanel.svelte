<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { SlidersHorizontal, Play, Pause, RotateCcw, Zap, Smartphone } from '@lucide/svelte';
	import type { ConfidenceLevel } from '$shared';
	let open = $state(false);
	let armReset = $state(false);
	const sim = $derived(app.state?.sim);
	const petugasUrl = $derived(location.protocol === 'https:' ? null : `${location.protocol}//${location.hostname}:5174`);
	const inject = (level: ConfidenceLevel) => app.act({ type: 'inject', level }, `Deteksi baru (confidence ${level}) disimulasikan`);
</script>

<div class="relative ml-auto">
	<button class="rounded-md p-1.5 text-ink-300 hover:bg-ink-800 hover:text-white" onclick={() => (open = !open)} aria-label="Kontrol demo" title="Kontrol demo">
		<SlidersHorizontal class="size-4" />
	</button>
	{#if open && sim}
		<div class="absolute bottom-9 left-0 z-50 w-72 rounded-xl border border-ink-700 bg-ink-800 p-4 text-[13px] text-ink-100 shadow-2xl">
			<div class="mb-3 flex items-center">
				<span class="font-semibold text-white">Kontrol demo</span>
				<span class="ml-auto text-[11px] text-ink-400">hanya untuk prototype</span>
			</div>
			<div class="flex items-center gap-2">
				<button class="btn-amber px-2.5 py-1.5 text-xs" onclick={() => app.act({ type: 'sim', running: !sim.running })}>
					{#if sim.running}<Pause class="size-3.5" />Jeda simulasi{:else}<Play class="size-3.5" />Jalankan{/if}
				</button>
				<button class="btn px-2.5 py-1.5 text-xs text-ink-200 hover:bg-ink-700" onclick={() => {
						if (!armReset) {
							armReset = true;
							setTimeout(() => (armReset = false), 3000);
							return;
						}
						armReset = false;
						app.act({ type: 'reset' }, 'Data simulasi direset');
					}}>
					<RotateCcw class="size-3.5" />{armReset ? 'Klik lagi untuk reset' : 'Reset data'}
				</button>
			</div>
			<label class="mt-3 block text-[11px] text-ink-400" for="spd">Percepatan hitung durasi: {sim.speed}×</label>
			<input id="spd" type="range" min="1" max="60" value={sim.speed} class="w-full accent-amber-500" onchange={(e) => app.act({ type: 'sim', speed: +e.currentTarget.value })} />
			<label class="mt-2 flex items-start gap-2">
				<input type="checkbox" class="mt-0.5 accent-amber-500" checked={sim.autoOfficer} onchange={(e) => app.act({ type: 'sim', autoOfficer: e.currentTarget.checked })} />
				<span>Petugas virtual menindak kasus otomatis <span class="text-ink-400">(matikan bila memakai aplikasi Android)</span></span>
			</label>
			<div class="mt-3 text-[11px] text-ink-400">Simulasikan deteksi baru</div>
			<div class="mt-1 flex gap-1.5">
				{#each ['tinggi', 'menengah', 'rendah'] as const as l (l)}
					<button class="btn flex-1 bg-ink-700 px-2 py-1.5 text-xs text-white hover:bg-ink-600" onclick={() => inject(l)}><Zap class="size-3" />{l}</button>
				{/each}
			</div>
			{#if petugasUrl}
				<a href={petugasUrl} target="_blank" rel="noreferrer" class="mt-3 flex items-center gap-2 text-amber-400 hover:underline"><Smartphone class="size-3.5" />Buka aplikasi petugas (web)</a>
			{/if}
		</div>
	{/if}
</div>
