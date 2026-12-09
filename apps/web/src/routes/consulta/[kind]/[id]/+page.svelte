<script>
	let { data } = $props();
	const record = $derived(data.record);
</script>

<svelte:head>
	<title>{record.kicker}</title>
</svelte:head>

<main>
	<article>
		<header>
			<img class="satet" src="/satet-login.png" alt="SATET" />
			<img class="gov" src="/gobernacion-verde.png" alt="Gobierno Bolivariano de Trujillo" />
		</header>
		<p class="kicker">{record.kicker}</p>
		<h1>{record.title}</h1>
		<p class="status">{record.statusLabel}</p>
		<dl>
			{#each record.facts as fact (fact[0])}
				<div>
					<dt>{fact[0]}</dt>
					<dd>{fact[1] || '—'}</dd>
				</div>
			{/each}
			<div class="total">
				<dt>{record.totalLabel}</dt>
				<dd>{record.total}</dd>
			</div>
		</dl>
	</article>
</main>

<style>
	main {
		min-height: 100vh;
		display: grid;
		align-content: center;
		justify-items: center;
		padding: 1.25rem 0.85rem 2rem;
		background:
			radial-gradient(420px 180px at 50% 0%, rgb(31 107 69 / 0.16), transparent 70%),
			var(--canvas);
	}

	article {
		width: min(100%, 28rem);
		padding: 1.15rem 1.1rem 1.3rem;
		border: 1px solid var(--line);
		border-radius: 1.5rem;
		background: var(--surface);
		box-shadow: var(--shadow);
	}

	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		margin-bottom: 1rem;
	}

	.satet,
	.gov {
		max-width: 46%;
		object-fit: contain;
	}

	.satet {
		height: 2.4rem;
	}

	.gov {
		height: 2rem;
	}

	.kicker {
		margin: 0;
		color: var(--wine);
		font-size: 0.75rem;
		font-weight: 750;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	h1 {
		margin: 0.3rem 0 0.75rem;
		color: var(--ink);
		font-size: 1.45rem;
		line-height: 1.2;
		overflow-wrap: anywhere;
	}

	.status {
		display: inline-block;
		margin: 0;
		padding: 0.35rem 0.75rem;
		border-radius: 999px;
		background: var(--ok-soft);
		color: var(--ok);
		font-weight: 750;
	}

	dl {
		display: grid;
		gap: 0.75rem;
		margin: 1.1rem 0 0;
	}

	dt {
		color: var(--muted);
		font-size: 0.72rem;
		font-weight: 750;
		letter-spacing: 0.05em;
		text-transform: uppercase;
	}

	dd {
		margin: 0.15rem 0 0;
		color: var(--ink);
		font-weight: 650;
		overflow-wrap: anywhere;
	}

	.total dd {
		font-size: 1.2rem;
	}
</style>
