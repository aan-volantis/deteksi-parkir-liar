<script lang="ts">
	import type { Snippet } from 'svelte';
	type Tone = 'amber' | 'ink' | 'muted' | 'good' | 'bad' | 'outline' | 'dark';
	let { tone = 'muted', size = 'sm', children, class: cls = '' }: { tone?: Tone; size?: 'xs' | 'sm'; children: Snippet; class?: string } = $props();
	const tones: Record<Tone, string> = {
		amber: 'bg-amber-500 text-ink-950',
		ink: 'bg-ink-900 text-white',
		dark: 'bg-ink-700 text-white',
		muted: 'bg-ink-200 text-ink-700',
		good: 'bg-good-100 text-good',
		bad: 'bg-bad-100 text-bad',
		outline: 'border border-ink-300 text-ink-700 bg-white'
	};
</script>

<span
	class="inline-flex items-center gap-1 rounded-full font-medium whitespace-nowrap {size === 'xs'
		? 'px-2 py-0.5 text-[11px]'
		: 'px-2.5 py-0.5 text-xs'} {tones[tone]} {cls}">{@render children()}</span
>
