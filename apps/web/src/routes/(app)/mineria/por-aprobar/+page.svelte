<script>
	import { enhance } from '$app/forms';
	import Alert from '#lib/components/Alert.svelte';
	import DataTable from '#lib/components/DataTable.svelte';
	import ViewLink from '#lib/components/ViewLink.svelte';
	import Screen from '#lib/components/Screen.svelte';
	import { confirmSubmit } from '#lib/confirm-decision.js';
	import TextField from '#lib/components/TextField.svelte';
	import { money, periodLabel } from '#lib/mining.js';

	let { data, form } = $props();
</script>

<Screen
	module="02"
	title="Por aprobar"
	description="Declaraciones y regalías que esperan la decisión del administrador. El uno por mil se resuelve en Retenciones."
	ready
>
	<div class="stack">
		{#if form?.message}
			<Alert tone={form.ok ? 'ok' : 'danger'}>{form.message}</Alert>
		{/if}
		{#if data.error}
			<Alert>{data.error}</Alert>
		{/if}

		<section>
			<h2>Minería</h2>
			{#if data.declarations.length === 0}
				<p class="note">No hay declaraciones mineras pendientes.</p>
			{:else}
				<DataTable>
					<thead>
						<tr>
							<th>Contribuyente</th>
							<th>Período</th>
							<th>Total</th>
							<th>Aviso</th>
							<th></th>
						</tr>
					</thead>
					<tbody>
						{#each data.declarations as declaration (declaration.id)}
							<tr>
								<td>
									<strong>{declaration.companyName}</strong>
									<div class="sub">{declaration.rifNumber}</div>
								</td>
								<td data-label="Período">{periodLabel(declaration.periodYear, declaration.periodMonth)}</td>
								<td data-label="Total">{money(declaration.totalVed)}</td>
								<td data-label="Aviso">
									{#if declaration.isExtemporaneous}
										<span class="late">Fuera de tiempo</span>
									{:else}
										En término
									{/if}
								</td>
								<td class="open">
									<ViewLink href={`/mineria/${declaration.id}`} />
								</td>
							</tr>
						{/each}
					</tbody>
				</DataTable>
			{/if}
		</section>

		<section>
			<h2>Regalías</h2>
			{#if data.royalties.length === 0}
				<p class="note">No hay regalías pendientes.</p>
			{:else}
				<DataTable>
					<thead>
						<tr>
							<th>Contribuyente</th>
							<th>Año</th>
							<th>Monto</th>
							<th></th>
						</tr>
					</thead>
					<tbody>
						{#each data.royalties as royalty (royalty.id)}
							<tr>
								<td>
									<strong>{royalty.companyName}</strong>
									<div class="sub">{royalty.rifNumber}</div>
								</td>
								<td data-label="Año">{royalty.periodYear}</td>
								<td data-label="Monto">{money(royalty.amountVed)}</td>
								<td class="decision">
									<form method="POST" action="?/resolveRoyalty" use:enhance use:confirmSubmit>
										<input type="hidden" name="id" value={royalty.id} />
										<input type="hidden" name="decision" value="APROBAR" />
										<button class="decide ok" type="submit" aria-label="Aprobar">
											<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5L20 7" /></svg>
											<span>Aprobar</span>
										</button>
									</form>
									<form class="reject" method="POST" action="?/resolveRoyalty" use:enhance use:confirmSubmit>
										<input type="hidden" name="id" value={royalty.id} />
										<input type="hidden" name="decision" value="RECHAZAR" />
										<TextField label="Motivo" name="rejectionReason" required maxlength="500" />
										<button class="decide no" type="submit" aria-label="Rechazar">
											<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
											<span>Rechazar</span>
										</button>
									</form>
								</td>
							</tr>
						{/each}
					</tbody>
				</DataTable>
			{/if}
		</section>

		<p class="note"><a href="/uno-por-mil">Revisar cargas del uno por mil</a></p>
	</div>
</Screen>

<style>
	.stack,
	section {
		display: grid;
		gap: 0.75rem;
	}

	h2 {
		margin: 0.4rem 0 0;
		font-size: 1.2rem;
	}

	.note,
	.sub {
		margin: 0;
		color: var(--muted);
	}

	.late {
		color: #9b1c1c;
		font-size: 1.05rem;
		font-weight: 800;
	}

	form,
	.reject {
		display: grid;
		gap: 0.45rem;
		margin: 0 0 0.45rem;
	}

	.open {
		width: 1%;
		white-space: nowrap;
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

	@media (max-width: 720px) {
		section :global(.wrap) {
			overflow: visible;
			border: 0;
			border-radius: 0;
			background: transparent;
			box-shadow: none;
		}

		section :global(table),
		section :global(tbody) {
			display: block;
		}

		section :global(thead) {
			display: none;
		}

		section :global(tr) {
			display: grid;
			gap: 0.45rem;
			margin-bottom: 0.75rem;
			padding: 0.95rem 1rem;
			border: 1px solid var(--line);
			border-radius: 1.15rem;
			background: var(--surface);
		}

		section :global(td) {
			display: block;
			padding: 0;
			border: 0;
			background: transparent;
		}

		section :global(td[data-label])::before {
			content: attr(data-label);
			display: block;
			margin-bottom: 0.12rem;
			color: var(--muted);
			font-size: 0.68rem;
			font-weight: 750;
			letter-spacing: 0.05em;
			text-transform: uppercase;
		}

		.decision {
			padding-top: 0.35rem;
			border-top: 1px solid var(--line);
		}

		form,
		.reject {
			width: 100%;
		}

		.decide {
			width: 100%;
		}
	}
</style>
