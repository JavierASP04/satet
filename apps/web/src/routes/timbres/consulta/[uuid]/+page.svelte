<script>
	let { data } = $props();
	const stamp = $derived(data.stamp);

	/** @param {string | null | undefined} value */
	function when(value) {
		if (!value) return '—';
		const date = new Date(value);
		if (Number.isNaN(date.getTime())) return value;
		return new Intl.DateTimeFormat('es-VE', {
			dateStyle: 'long',
			timeZone: 'America/Caracas'
		}).format(date);
	}
</script>

<svelte:head>
	<title>Timbre {stamp.serial}</title>
</svelte:head>

<main>
	<article>
		<header>
			<img class="satet" src="/satet-login.png" alt="SATET" />
			<img class="gov" src="/gobernacion-verde.png" alt="Gobierno Bolivariano de Trujillo" />
		</header>
		<p class="kicker">Timbre fiscal</p>
		<h1>{stamp.concept ?? 'Consulta del timbre'}</h1>
		<p class="status" data-status={stamp.statusLabel === 'Vencido' ? 'VENCIDO' : stamp.status}>
			{stamp.statusLabel}
		</p>
		{#if !stamp.reusable}
			<p class="lock">Este timbre no se puede volver a usar.</p>
		{/if}
		<dl>
			<div>
				<dt>Serial</dt>
				<dd>{stamp.serial}</dd>
			</div>
			<div>
				<dt>Contribuyente</dt>
				<dd>{stamp.taxpayer || '—'}</dd>
			</div>
			<div>
				<dt>Documento</dt>
				<dd>{stamp.rif || '—'}</dd>
			</div>
			<div>
				<dt>Trámite</dt>
				<dd>{stamp.concept ?? '—'}</dd>
			</div>
			<div>
				<dt>Emitido</dt>
				<dd>{when(stamp.issuedAt)}</dd>
			</div>
			<div>
				<dt>Caduca</dt>
				<dd>{stamp.validityNote || '—'}</dd>
			</div>
			<div>
				<dt>Días restantes</dt>
				<dd>{stamp.daysRemaining ?? '—'}</dd>
			</div>
			<div>
				<dt>Monto</dt>
				<dd>{stamp.amountEur} EUR · {stamp.amountVed} VES</dd>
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

	.satet {
		height: 2.4rem;
		max-width: 46%;
		object-fit: contain;
	}

	.gov {
		height: 2rem;
		max-width: 42%;
		object-fit: contain;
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

	.status[data-status='CONSUMIDO'],
	.status[data-status='VENCIDO'],
	.status[data-status='ANULADO'],
	.status[data-status='RECHAZADO'] {
		background: var(--danger-soft);
		color: var(--danger);
	}

	.status[data-status='SOLICITADO'] {
		background: var(--warning-soft);
		color: var(--warning);
	}

	.lock {
		margin: 0.75rem 0 0;
		color: var(--danger);
		font-weight: 700;
	}

	dl {
		display: grid;
		gap: 0.75rem;
		margin: 1.1rem 0 0;
	}

	div {
		min-width: 0;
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
</style>
