<script>
	import { enhance } from '$app/forms';
	import Alert from '#lib/components/Alert.svelte';
	import DataTable from '#lib/components/DataTable.svelte';
	import Screen from '#lib/components/Screen.svelte';

	let { data, form } = $props();
</script>

<Screen
	module="04"
	title="Solicitudes de timbre"
	description="El timbre se aprueba cuando el pago ya fue registrado y conciliado. Rechazar pide un motivo."
	ready
>
	<div class="stack">
		{#if form?.message}
			<Alert tone={form.ok ? 'ok' : 'danger'}>{form.message}</Alert>
		{/if}
		{#if data.error}
			<Alert>{data.error}</Alert>
		{/if}
		{#if data.stamps.length === 0}
			<p class="note">No hay solicitudes pendientes.</p>
		{:else}
			<div class="requests">
				<DataTable>
					<thead>
						<tr>
							<th>Contribuyente</th>
							<th>Concepto</th>
							<th>Monto</th>
							<th></th>
						</tr>
					</thead>
					<tbody>
						{#each data.stamps as stamp (stamp.uuid)}
							<tr>
								<td>
									<strong>{stamp.taxpayer || '—'}</strong>
								</td>
								<td data-label="Concepto">{stamp.concept ?? '—'}</td>
								<td data-label="Monto">{stamp.amountVed} VES</td>
								<td class="decision">
									<form method="POST" use:enhance>
										<input type="hidden" name="uuid" value={stamp.uuid} />
										<input type="hidden" name="decision" value="APROBAR" />
										<button class="decide ok" type="submit">Aprobar</button>
									</form>
									<form class="reject" method="POST" use:enhance>
										<input type="hidden" name="uuid" value={stamp.uuid} />
										<input type="hidden" name="decision" value="RECHAZAR" />
										<label>
											<span>Motivo</span>
											<input name="rejectionReason" required maxlength="500" />
										</label>
										<button class="decide no" type="submit">Rechazar</button>
									</form>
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
		gap: 1rem;
	}

	.note {
		margin: 0;
		color: var(--muted);
	}

	.decision,
	form,
	.reject,
	label {
		display: grid;
		gap: 0.4rem;
		min-width: 0;
		margin: 0;
	}

	.reject {
		margin-top: 0.45rem;
	}

	label span {
		color: var(--muted);
		font-size: 0.72rem;
		font-weight: 750;
		letter-spacing: 0.05em;
		text-transform: uppercase;
	}

	input {
		width: 100%;
		min-width: 0;
		padding: 0.7rem 0.8rem;
		border: 1px solid var(--line);
		border-radius: 0.8rem;
		background: #fff;
		color: var(--ink);
	}

	.decide {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-height: 2.5rem;
		padding: 0.35rem 0.9rem;
		border: 1px solid transparent;
		border-radius: 999px;
		font: inherit;
		font-weight: 750;
		cursor: pointer;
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

	@media (max-width: 800px) {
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
			gap: 0.5rem;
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

		.decision {
			padding-top: 0.45rem;
			border-top: 1px solid var(--line);
		}

		.decide {
			width: 100%;
		}
	}
</style>
