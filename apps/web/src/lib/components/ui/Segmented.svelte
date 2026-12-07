<script lang="ts" generics="T extends string">
	let { value = $bindable(), options }: { value: T; options: { value: T; label: string }[] } = $props();
</script>

<div class="inline-flex rounded-full bg-ink-200/70 p-0.5 text-xs font-medium">
	{#each options as o (o.value)}
		<button
			class="rounded-full px-3 py-1 transition {value === o.value ? 'bg-ink-900 text-white shadow' : 'text-ink-700 hover:text-ink-900'}"
			onclick={() => (value = o.value)}>{o.label}</button
		>
	{/each}
</div>
