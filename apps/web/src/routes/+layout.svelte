<script>
	import { onMount } from 'svelte';
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import { installSubmitPending } from '#lib/submit-pending.js';

	let { children } = $props();

	onMount(() => installSubmitPending().destroy);

	/** @param {PageTransitionEvent} event */
	function onPageShow(event) {
		if (event.persisted) globalThis.location.reload();
	}
</script>

<svelte:window onpageshow={onPageShow} />

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

{@render children()}
