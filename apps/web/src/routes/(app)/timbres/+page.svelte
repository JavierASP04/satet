<script>
	import Alert from '#lib/components/Alert.svelte';
	import Button from '#lib/components/Button.svelte';
	import DataTable from '#lib/components/DataTable.svelte';
	import Screen from '#lib/components/Screen.svelte';
	import { formatCalendarDate, formatEur, formatRate, formatRegisteredAt, formatVed } from '#lib/bcv.js';
	import { stampStatusLabel } from '#lib/stamps.js';

	let { data } = $props();

	/** @param {string} status */
	function tone(status) {
		if (status === 'ACTIVO') return 'ok';
		if (status === 'ANULADO' || status === 'RECHAZADO') return 'bad';
		return 'used';
	}
</script>

<Screen
	module="04"
	title="Mis timbres fiscales"
	description="Tasa vigente y todos los timbres que has comprado. La planilla se imprime cuando el pago está aprobado."
	ready
>
	<div class="stack">
		{#if data.error}
			<Alert>{data.error}</Alert>
		{:else if data.rate}
			<section class="hero">
				<div class="figure">
					<p class="kicker">Tasa vigente</p>
					<p class="amount">{formatRate(data.rate.rateInVed)}</p>
					<p class="unit">VES por 1 EUR</p>
				</div>
				<div class="meta">
					<dl>
						<div>
							<dt>Vigencia</dt>
							<dd>{formatCalendarDate(data.rate.effectiveDate)}</dd>
						</div>
						<div>
							<dt>Registrada</dt>
							<dd>{formatRegisteredAt(data.rate.createdAt)}</dd>
						</div>
						<div>
							<dt>Conversión</dt>
							<dd>1 EUR = {formatRate(data.rate.rateInVed)} VES</dd>
						</div>
					</dl>
					<Button href="/timbres/comprar">Comprar timbre</Button>
				</div>
			</section>
		{:else}
			<section class="empty">
				<p class="kicker">Tasa vigente</p>
				<h2>Sin tasa vigente</h2>
				<p>Todavía no hay una tasa EUR/VES registrada para hoy ni para un día anterior.</p>
				<Button href="/timbres/comprar">Ver el tabulador</Button>
			</section>
		{/if}

		{#if data.stamps.length === 0}
			<section class="empty">
				<p class="kicker">Compras</p>
				<h2>Sin timbres comprados</h2>
				<p>
					Los timbres que compres quedan en esta tabla. Cuando administración apruebe el pago,
					puedes imprimir la planilla con su código QR.
				</p>
			</section>
		{:else}
			<p class="note">
				{data.stamps.length === 1 ? '1 timbre comprado' : `${data.stamps.length} timbres comprados`}.
				La planilla, con su QR, se imprime cuando el pago está aprobado.
			</p>
			<div class="requests">
			<DataTable>
				<thead>
					<tr>
						<th>Concepto</th>
						<th>Euros</th>
						<th>Bolívares</th>
						<th>Emitido</th>
						<th>Estado</th>
						<th></th>
					</tr>
				</thead>
				<tbody>
					{#each data.stamps as stamp (stamp.uuid)}
						<tr>
							<td>
								<p class="concept">{stamp.concept || stamp.feeCode}</p>
								<p class="serial">{stamp.feeCode} · {stamp.uuid}</p>
								{#if stamp.taxpayer || stamp.rif}
									<p class="serial">{stamp.taxpayer}{stamp.rif ? ` · ${stamp.rif}` : ''}</p>
								{/if}
							</td>
							<td data-label="Euros">{formatEur(stamp.amountEur)}</td>
							<td data-label="Bolívares">
								{formatVed(Number(stamp.amountVed))}
								{#if stamp.bcvRate}
									<p class="serial">Tasa {formatRate(stamp.bcvRate)}</p>
								{/if}
							</td>
							<td data-label="Emitido">{formatRegisteredAt(stamp.issuedAt)}</td>
							<td data-label="Estado">
								<span class="pill {tone(stamp.status)}">{stampStatusLabel(stamp.status)}</span>
							</td>
							<td class="open">
								{#if stamp.status === 'ACTIVO' || stamp.status === 'CONSUMIDO'}
									<a href="/timbres/{stamp.uuid}/pdf" target="_blank" rel="noopener">
										Imprimir planilla
									</a>
								{:else if stamp.status === 'RECHAZADO'}
									<span class="serial">Rechazado</span>
								{:else if stamp.status === 'ANULADO'}
									<span class="serial">Anulado</span>
								{:else}
									<span class="serial">Pendiente de aprobación</span>
								{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</DataTable>
			</div>
		{/if}
	</div>
</Screen>

<style>
	.stack {
		display: grid;
		gap: 0.85rem;
	}

	.hero {
		display: grid;
		grid-template-columns: minmax(16rem, 1.15fr) minmax(16rem, 0.9fr);
		overflow: hidden;
		border: 1px solid var(--line);
		border-radius: 1.5rem;
		background: var(--surface);
		box-shadow: 0 12px 32px rgb(15 46 34 / 0.06);
	}

	.figure {
		display: grid;
		align-content: end;
		gap: 0.35rem;
		min-height: 16.5rem;
		padding: 1.5rem 1.45rem;
		background:
			radial-gradient(420px 180px at 0% 0%, rgb(255 255 255 / 0.08), transparent 60%),
			var(--wine-deep);
		color: #fff;
	}

	.kicker {
		margin: 0;
		font-size: 0.72rem;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	.figure .kicker,
	.unit {
		color: var(--sidebar-muted);
	}

	.amount {
		margin: 0.35rem 0 0;
		font-family: var(--display);
		font-size: clamp(2.8rem, 5vw, 4.2rem);
		font-weight: 650;
		letter-spacing: -0.05em;
		line-height: 0.95;
	}

	.unit {
		margin: 0;
	}

	.meta {
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: 1.25rem;
		padding: 1.4rem 1.35rem;
	}

	dl {
		display: grid;
		gap: 0.95rem;
		margin: 0;
	}

	dt {
		color: var(--muted);
		font-size: 0.72rem;
		font-weight: 700;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	dd {
		margin: 0.15rem 0 0;
		font-size: 1.05rem;
		font-weight: 650;
	}

	.empty {
		display: grid;
		justify-items: start;
		gap: 0.35rem;
		max-width: 40rem;
		padding: 1.4rem 1.35rem;
		border: 1px solid var(--line);
		border-radius: 1.5rem;
		background: var(--surface);
		box-shadow: 0 12px 32px rgb(15 46 34 / 0.06);
	}

	.empty .kicker {
		color: var(--muted);
	}

	.empty h2 {
		margin: 0.35rem 0 0.15rem;
		font-size: 1.55rem;
	}

	.empty p {
		margin: 0 0 0.55rem;
		color: var(--muted);
	}

	.note {
		margin: 0;
		color: var(--muted);
		font-size: 0.92rem;
	}

	.concept {
		margin: 0;
		font-weight: 650;
	}

	.serial {
		margin: 0.2rem 0 0;
		color: var(--muted);
		font-size: 0.78rem;
		overflow-wrap: anywhere;
	}

	td a {
		font-weight: 650;
	}


	.pill.ok {
		background: var(--ok-soft);
		color: var(--ok);
	}

	.pill.used {
		background: var(--wine-soft);
		color: var(--wine-dark);
	}

	.pill.bad {
		background: var(--danger-soft);
		color: var(--danger);
	}

	@media (max-width: 800px) {
		.hero {
			grid-template-columns: 1fr;
		}

		.figure {
			min-height: 12rem;
		}

		.requests :global(.wrap) {
			overflow: visible;
			border: 0;
			background: transparent;
			box-shadow: none;
		}

		.requests :global(table),
		.requests :global(tbody) {
			display: block;
		}

		.requests :global(thead) {
			display: none;
		}

		.requests :global(tr) {
			display: grid;
			gap: 0.45rem;
			margin-bottom: 0.75rem;
			padding: 0.95rem 1rem;
			border: 1px solid var(--line);
			border-radius: 1.15rem;
			background: var(--surface);
		}

		.requests :global(td) {
			display: block;
			min-width: 0;
			padding: 0;
			border: 0;
			background: transparent;
			overflow-wrap: anywhere;
		}

		.requests :global(td[data-label])::before {
			content: attr(data-label);
			display: block;
			margin-bottom: 0.12rem;
			color: var(--muted);
			font-size: 0.68rem;
			font-weight: 750;
			letter-spacing: 0.05em;
			text-transform: uppercase;
		}

		.open {
			padding-top: 0.35rem;
			border-top: 1px solid var(--line);
		}
	}
</style>
