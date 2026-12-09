<script>
	import { enhance } from '$app/forms';
	import Alert from '#lib/components/Alert.svelte';
	import DataTable from '#lib/components/DataTable.svelte';
	import Placeholder from '#lib/components/Placeholder.svelte';
	import Screen from '#lib/components/Screen.svelte';
	import { confirmSubmit } from '#lib/confirm-decision.js';

	let { data, form } = $props();

	/** @param {string | null | undefined} value */
	function when(value) {
		if (!value) return '—';
		return new Intl.DateTimeFormat('es-VE', { dateStyle: 'medium' }).format(new Date(value));
	}
</script>

<Screen
	module="01"
	title="Solicitudes de creación de expediente"
	description="Peticiones de expediente que el administrador todavía no decide."
	ready
>
	<div class="stack">
		{#if form?.message}
			<Alert tone={form.ok ? 'ok' : 'danger'}>{form.message}</Alert>
		{/if}
		{#if data.error}
			<Alert>{data.error}</Alert>
		{:else if data.taxpayers.length === 0}
			<Placeholder title="Bandeja vacía" text="No hay solicitudes de creación de expediente." />
		{:else}
			<section class="board">
				<div class="figure">
					<p class="kicker">Por aprobar</p>
					<p class="amount">{data.taxpayers.length}</p>
					<p class="unit">{data.taxpayers.length === 1 ? 'expediente' : 'expedientes'}</p>
				</div>
				<div class="meta">
					<p>
						Aprobar habilita declaraciones, retenciones y timbres. Rechazar borra los datos de la
						solicitud.
					</p>
				</div>
			</section>
			<div class="requests">
			<DataTable>
				<thead>
					<tr>
						<th>Contribuyente</th>
						<th>RIF</th>
						<th>Correo</th>
						<th>Registro</th>
						<th></th>
					</tr>
				</thead>
				<tbody>
					{#each data.taxpayers as taxpayer (taxpayer.id)}
						<tr>
							<td>
								<strong>{taxpayer.companyName}</strong>
								<div class="sub">{taxpayer.legalRepresentativeName}</div>
							</td>
							<td>{taxpayer.rifNumber}</td>
							<td>{taxpayer.email}</td>
							<td>{when(taxpayer.createdAt)}</td>
							<td>
								<div class="actions">
									<form method="POST" action="?/approve" use:enhance use:confirmSubmit>
										<input type="hidden" name="id" value={taxpayer.id} />
										<button class="decide ok" type="submit" aria-label="Aprobar">
											<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5L20 7" /></svg>
											<span>Aprobar</span>
										</button>
									</form>
									<form method="POST" action="?/reject" use:enhance use:confirmSubmit>
										<input type="hidden" name="id" value={taxpayer.id} />
										<button class="decide no" type="submit" aria-label="Rechazar y eliminar">
											<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
											<span>Rechazar</span>
										</button>
									</form>
								</div>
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
		gap: 0.9rem;
	}

	.board {
		display: grid;
		grid-template-columns: minmax(12rem, 0.55fr) minmax(16rem, 1fr);
		overflow: hidden;
		border: 1px solid var(--line);
		border-radius: 1.5rem;
		background: var(--surface);
		box-shadow: 0 12px 32px rgb(15 46 34 / 0.06);
	}

	.figure {
		display: grid;
		align-content: end;
		gap: 0.25rem;
		min-height: 11rem;
		padding: 1.3rem 1.25rem;
		background:
			radial-gradient(280px 120px at 0% 0%, rgb(255 255 255 / 0.08), transparent 60%),
			var(--wine-deep);
		color: #fff;
	}

	.kicker,
	.unit {
		margin: 0;
		color: var(--sidebar-muted);
		font-size: 0.72rem;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	.amount {
		margin: 0.15rem 0 0;
		font-family: var(--display);
		font-size: 3.2rem;
		font-weight: 650;
		letter-spacing: -0.05em;
		line-height: 0.95;
	}

	.meta {
		display: grid;
		align-content: center;
		padding: 1.3rem 1.35rem;
	}

	.meta p {
		max-width: 28rem;
		margin: 0;
		color: var(--muted);
		font-size: 1.02rem;
	}

	@media (max-width: 800px) {
		.board {
			grid-template-columns: 1fr;
		}

		.figure {
			min-height: 0;
			padding: 1rem 1.05rem;
		}

		.amount {
			font-size: 2.4rem;
		}
	}

	@media (max-width: 720px) {
		.requests :global(.wrap) {
			overflow: visible;
			border: 0;
			border-radius: 0;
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
			box-shadow: 0 10px 24px rgb(15 46 34 / 0.05);
		}

		.requests :global(td) {
			display: block;
			padding: 0;
			border: 0;
			background: transparent;
		}

		.requests :global(td:nth-child(2))::before,
		.requests :global(td:nth-child(3))::before,
		.requests :global(td:nth-child(4))::before {
			display: block;
			margin-bottom: 0.1rem;
			color: var(--muted);
			font-size: 0.68rem;
			font-weight: 700;
			letter-spacing: 0.06em;
			text-transform: uppercase;
		}

		.requests :global(td:nth-child(2))::before {
			content: 'RIF';
		}

		.requests :global(td:nth-child(3))::before {
			content: 'Correo';
		}

		.requests :global(td:nth-child(4))::before {
			content: 'Registro';
		}
	}

	.sub {
		color: var(--muted);
		font-size: 0.88rem;
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.45rem;
	}

	.decide {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.35rem;
		min-height: 2.5rem;
		padding: 0.35rem 0.85rem;
		border: 1px solid transparent;
		border-radius: 999px;
		font: inherit;
		font-weight: 750;
		cursor: pointer;
	}

	.decide svg {
		width: 1.1rem;
		height: 1.1rem;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.decide.ok {
		background: var(--wine);
		color: #fff;
	}

	.decide.no {
		border-color: var(--line);
		background: #fff;
		color: var(--danger);
	}

	form {
		margin: 0;
	}

	@media (max-width: 720px) {
		.decide span {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}

		.decide {
			width: 2.6rem;
			height: 2.6rem;
			padding: 0;
		}
	}
</style>
