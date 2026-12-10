<script>
	import { page } from '$app/state';
	import { APP_NAME } from '@satet/shared';
	import Button from '#lib/components/Button.svelte';
	import { MANUALS } from '#lib/manuals.js';

	let { data, children } = $props();

	const current = $derived(MANUALS.find((manual) => manual.href === page.url.pathname) ?? MANUALS[0]);
</script>

<svelte:head>
	<title>{current.title} · {APP_NAME}</title>
</svelte:head>

<div class="page">
	<header>
		<a class="brand" href="/">
			<span>S</span>
			{APP_NAME}
		</a>
		<Button href={data.backHref} variant="ghost">{data.backLabel}</Button>
	</header>

	{#key page.url.pathname}
		<div class="screen-in">
			<p class="kicker">Gobernación del Estado Trujillo</p>
			<h1>{current.title}</h1>
			<p class="lede">{current.lede}</p>

			{#if data.ownManual && data.ownManual !== page.url.pathname}
				<p class="yours">
					<a href={data.ownManual}>Abrir el manual de tu rol</a>
				</p>
			{/if}

			<nav class="books" aria-label="Manuales">
				{#each MANUALS as manual (manual.href)}
					<a href={manual.href} aria-current={manual.href === current.href ? 'page' : undefined}>
						{manual.label}
					</a>
				{/each}
			</nav>

			<article>
				{@render children()}
			</article>
		</div>
	{/key}
</div>

<style>
	.page {
		max-width: 46rem;
		margin: 0 auto;
		padding: 1.25rem 1.25rem 4rem;
	}

	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		margin-bottom: 2rem;
	}

	.brand {
		display: inline-flex;
		align-items: center;
		gap: 0.55rem;
		color: var(--ink);
		font-weight: 750;
		text-decoration: none;
	}

	.brand span {
		display: grid;
		width: 2rem;
		height: 2rem;
		place-items: center;
		border-radius: 0.7rem;
		background: var(--wine-deep);
		color: #fff;
	}

	.kicker {
		margin: 0;
		color: var(--wine);
		font-size: 0.82rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}

	h1 {
		margin: 0.35rem 0 0;
		font-family: var(--display);
		font-size: 2.4rem;
		letter-spacing: -0.04em;
		overflow-wrap: anywhere;
	}

	.lede,
	.yours {
		margin: 0.8rem 0 0;
		color: var(--muted);
		font-size: 1.05rem;
	}

	.yours a {
		font-weight: 700;
	}

	.books {
		display: flex;
		flex-wrap: wrap;
		gap: 0.45rem;
		margin: 1.4rem 0 0.2rem;
	}

	.books a {
		padding: 0.35rem 0.7rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: #fff;
		color: var(--ink);
		font-size: 0.88rem;
		text-decoration: none;
	}

	.books a[aria-current='page'] {
		background: var(--wine-deep);
		border-color: var(--wine-deep);
		color: #fff;
	}

	article :global(section) {
		margin-top: 2rem;
		padding-top: 0.2rem;
	}

	article :global(h2) {
		margin: 0 0 0.6rem;
		font-size: 1.45rem;
		letter-spacing: -0.03em;
	}

	article :global(p),
	article :global(li) {
		color: var(--ink);
	}

	article :global(ul) {
		margin: 0.4rem 0 0.8rem;
		padding-left: 1.15rem;
	}

	article :global(li + li) {
		margin-top: 0.35rem;
	}

	article :global(.toc) {
		display: flex;
		flex-wrap: wrap;
		gap: 0.45rem;
		margin: 1.2rem 0 0;
		padding: 0;
		list-style: none;
	}

	article :global(.toc a) {
		color: var(--wine-dark);
		font-size: 0.92rem;
		font-weight: 650;
	}

	article :global(.cards) {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr));
		gap: 0.7rem;
		margin: 0.8rem 0 0;
		padding: 0;
		list-style: none;
	}

	article :global(.cards a) {
		display: grid;
		gap: 0.25rem;
		height: 100%;
		padding: 0.9rem 1rem;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: #fff;
		color: inherit;
		text-decoration: none;
	}

	article :global(.cards strong) {
		color: var(--wine-deep);
	}

	article :global(.cards span) {
		color: var(--muted);
		font-size: 0.9rem;
	}

	@media (max-width: 640px) {
		.page {
			padding: 1rem 0.9rem 3rem;
		}

		header {
			align-items: flex-start;
			flex-wrap: wrap;
		}

		h1 {
			font-size: 1.85rem;
		}
	}
</style>
