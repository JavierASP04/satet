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
	<p class="brand">Gobernación del Estado Trujillo · SATET</p>
	<h1>Timbre fiscal</h1>
	<p class="status" data-status={stamp.statusLabel === 'Vencido' ? 'VENCIDO' : stamp.status}>
		{stamp.statusLabel}
	</p>
	{#if !stamp.reusable}
		<p class="lock">Este timbre no se puede volver a usar.</p>
	{/if}
	<dl>
		<div><dt>Serial</dt><dd>{stamp.serial}</dd></div>
		<div><dt>Contribuyente</dt><dd>{stamp.taxpayer}</dd></div>
		<div><dt>Documento</dt><dd>{stamp.rif}</dd></div>
		<div><dt>Trámite</dt><dd>{stamp.concept ?? '—'}</dd></div>
		<div><dt>Emitido</dt><dd>{when(stamp.issuedAt)}</dd></div>
		<div><dt>Caduca</dt><dd>{stamp.validityNote}</dd></div>
		<div><dt>Días restantes</dt><dd>{stamp.daysRemaining ?? '—'}</dd></div>
		<div><dt>Monto</dt><dd>{stamp.amountEur} EUR · {stamp.amountVed} VES</dd></div>
	</dl>
</main>

<style>
	main {
		max-width: 36rem;
		margin: 2rem auto;
		padding: 1.25rem;
		font-family: Georgia, serif;
		color: #14211a;
	}

	.brand {
		margin: 0;
		color: #5c6b62;
		font-size: 0.9rem;
	}

	h1 {
		margin: 0.35rem 0 0.75rem;
	}

	.status {
		display: inline-block;
		margin: 0;
		padding: 0.35rem 0.7rem;
		border-radius: 999px;
		background: #e8f4ee;
		color: #174e32;
		font-weight: 700;
	}

	.status[data-status='CONSUMIDO'],
	.status[data-status='VENCIDO'],
	.status[data-status='ANULADO'],
	.status[data-status='RECHAZADO'] {
		background: #fdeceb;
		color: #9b1c1c;
	}

	.lock {
		margin: 0.75rem 0 0;
		color: #9b1c1c;
		font-weight: 700;
	}

	dl {
		display: grid;
		gap: 0.85rem;
		margin-top: 1.25rem;
	}

	dt {
		color: #1f6b45;
		font-size: 0.75rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}

	dd {
		margin: 0.15rem 0 0;
		overflow-wrap: anywhere;
	}
</style>
