<script lang="ts">
	import { onMount } from 'svelte';
	import { app, go } from '$lib/app.svelte';
	import { ROLE_HOME } from '$lib/nav';
	onMount(() => {
		app.init(); // idempoten; memastikan peran tersimpan sudah dimuat sebelum diarahkan
		go(ROLE_HOME[app.role]);
	});
</script>
