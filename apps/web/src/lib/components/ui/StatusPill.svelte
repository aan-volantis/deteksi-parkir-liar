<script lang="ts">
	import { STATUS_LABEL, type ViolationCase } from '$shared';
	import Pill from './Pill.svelte';
	let { c, size = 'sm' }: { c: ViolationCase; size?: 'xs' | 'sm' } = $props();
	const tone = $derived(
		c.status === 'validasi' ? 'amber' : c.status === 'dikirim' ? 'ink' : c.status === 'eskalasi' ? 'bad' : c.status === 'ditutup' ? 'good' : 'muted'
	);
</script>

<Pill tone={tone} {size}>{STATUS_LABEL[c.status]}{c.status === 'ditutup' && c.outcome ? ` · ${c.outcome}` : ''}</Pill>
