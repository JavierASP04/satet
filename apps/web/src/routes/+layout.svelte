<script>
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';

	let { children } = $props();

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
