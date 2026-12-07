<script lang="ts">
	import type { Snippet } from 'svelte';
	import { X } from '@lucide/svelte';
	let { open = $bindable(false), title, children, footer }: { open: boolean; title: string; children: Snippet; footer?: Snippet } = $props();
	let dlg: HTMLDialogElement | undefined = $state();
	$effect(() => {
		if (!dlg) return;
		if (open && !dlg.open) dlg.showModal();
		if (!open && dlg.open) dlg.close();
	});
</script>

<dialog bind:this={dlg} onclose={() => (open = false)} class="m-auto w-[min(92vw,480px)] rounded-xl border border-ink-200 bg-panel p-0 text-ink-900 shadow-2xl backdrop:bg-ink-950/40">
	<header class="flex items-center border-b border-ink-200 px-5 py-3">
		<h2 class="font-semibold">{title}</h2>
		<button class="ml-auto rounded p-1 text-ink-500 hover:bg-ink-100" onclick={() => (open = false)} aria-label="Tutup"><X class="size-4" /></button>
	</header>
	<div class="px-5 py-4">{@render children()}</div>
	{#if footer}<footer class="flex justify-end gap-2 border-t border-ink-200 px-5 py-3">{@render footer()}</footer>{/if}
</dialog>
