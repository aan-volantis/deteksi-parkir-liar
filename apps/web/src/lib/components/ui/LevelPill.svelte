<script lang="ts">
	import { LEVEL_LABEL, type ConfidenceLevel } from '$shared';
	import Pill from './Pill.svelte';
	let { level, confidence }: { level: ConfidenceLevel; confidence?: number } = $props();
</script>

<Pill tone={level === 'tinggi' ? 'ink' : level === 'menengah' ? 'outline' : 'muted'}>
	<span class="inline-block size-1.5 rounded-full {level === 'tinggi' ? 'bg-amber-400' : level === 'menengah' ? 'bg-amber-500' : 'bg-ink-400'}"></span>
	{LEVEL_LABEL[level]}{confidence !== undefined ? ` · ${Math.round(confidence * 100)}%` : ''}
</Pill>
