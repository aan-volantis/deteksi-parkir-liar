<script lang="ts">
	import { app } from '$lib/app.svelte';
	const label = $derived(app.mode === 'live' ? (app.connected ? 'Terhubung' : 'Menyambung…') : app.mode === 'lokal' ? 'Mode demo lokal' : 'Menghubungkan…');
	const dot = $derived(app.mode === 'live' && app.connected ? 'bg-good' : app.mode === 'lokal' ? 'bg-amber-500' : 'bg-bad');
</script>

<span class="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium"><span class="size-1.5 rounded-full {dot}"></span>{label}</span>
