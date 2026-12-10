<script>
	import Calculator from '#lib/components/Calculator.svelte';
	import { visibleNavigation } from '#lib/navigation.js';

	let { rates = [], role = '', showLinks = true } = $props();

	const links = $derived(
		showLinks
			? visibleNavigation(role)
					.flatMap((group) => group.items)
					.filter((item) => item.href !== '/reportes' && !item.home)
			: []
	);
	const series = $derived(
		rates
			.map((rate) => ({ date: rate.effectiveDate, value: Number(rate.rateInVed) }))
			.filter((point) => Number.isFinite(point.value))
	);
	const chart = $derived.by(() => {
		if (series.length < 2) return null;
		const width = 640;
		const height = 180;
		const pad = 16;
		const min = Math.min(...series.map((point) => point.value));
		const max = Math.max(...series.map((point) => point.value));
		const span = max - min || 1;
		const step = (width - pad * 2) / (series.length - 1);
		const coords = series.map((point, index) => {
			const x = pad + index * step;
			const y = height - pad - ((point.value - min) / span) * (height - pad * 2);
			return `${x},${y}`;
		});
		return { width, height, line: coords.join(' '), last: series.at(-1) };
	});

	let open = $state(false);

	/** @param {number} value */
	function money(value) {
		if (!Number.isFinite(value)) return '—';
		return new Intl.NumberFormat('es-VE', {
			minimumFractionDigits: 2,
			maximumFractionDigits: 2
		}).format(value);
	}
</script>

<section class="desk" aria-label="Tasa y accesos">
	<div class="rate">
		<p class="kicker">Tasa euro</p>
		{#if chart}
			<p class="now">1 EUR = {money(chart.last.value)} VES</p>
			<p class="when">{chart.last.date}</p>
			<svg viewBox="0 0 {chart.width} {chart.height}" role="img" aria-label="Histórico de la tasa euro">
				<polyline points={chart.line} fill="none" stroke="currentColor" stroke-width="3" />
			</svg>
		{:else}
			<p>Todavía no hay historial suficiente para el gráfico.</p>
		{/if}
		<button type="button" onclick={() => (open = true)}>Calculadora</button>
	</div>
	{#if links.length}
		<ul class="access">
			{#each links as item (item.href)}
				<li><a href={item.href}>{item.label}</a></li>
			{/each}
		</ul>
	{/if}
</section>

<Calculator {rates} bind:open />

<style>
	.desk {
		display: grid;
		gap: 0.85rem;
	}

	.rate {
		border: 1px solid var(--line);
		border-radius: 1.1rem;
		background: var(--surface);
	}

	.rate {
		padding: 0.9rem 1rem 1rem;
	}

	.kicker,
	.when {
		margin: 0;
		color: var(--muted);
		font-size: 0.78rem;
	}

	.now {
		margin: 0.25rem 0;
		font-size: clamp(1.05rem, 4.2vw, 1.35rem);
		font-weight: 750;
		overflow-wrap: anywhere;
	}

	svg {
		display: block;
		width: 100%;
		height: 9rem;
		margin: 0.4rem 0 0.7rem;
		color: var(--wine);
	}

	.rate > button {
		border: 0;
		border-radius: 999px;
		background: var(--wine);
		color: #fff;
		font: inherit;
		font-size: 0.82rem;
		font-weight: 700;
		padding: 0.45rem 0.9rem;
		min-height: 2.4rem;
		cursor: pointer;
	}

	.access {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.access a {
		display: inline-block;
		padding: 0.22rem 0.55rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--surface);
		color: var(--ink);
		font-size: 0.75rem;
		font-weight: 650;
		text-decoration: none;
	}
</style>
