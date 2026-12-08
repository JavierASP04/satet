<script>
	import { untrack } from 'svelte';
	import { MINING_ACTIVITIES } from '@satet/shared';
	import Alert from '#lib/components/Alert.svelte';
	import Button from '#lib/components/Button.svelte';
	import Screen from '#lib/components/Screen.svelte';
	import { ACTIVITY_LABELS } from '#lib/mining.js';

	let { data, form } = $props();

	const activities = Object.values(MINING_ACTIVITIES);
	const notes = {
		[MINING_ACTIVITIES.EXTRACCION]: 'Material que sale del yacimiento, medido en metros cúbicos.',
		[MINING_ACTIVITIES.PROCESAMIENTO]: 'Material que pasa por planta o por beneficio.',
		[MINING_ACTIVITIES.SUBPRODUCTO]: 'Producto o subproducto ya elaborado.',
		[MINING_ACTIVITIES.PREMEZCLADO]: 'Mezcla preparada antes de salir de la planta.'
	};

	/** @type {Record<string, string>} */
	let values = $state(untrack(() => readRates(data.rates)));

	$effect(() => {
		const next = form?.rates ?? data.rates;
		if (!next) return;
		values = readRates(next);
	});

	/** @param {Record<string, number | string> | null | undefined} source */
	function readRates(source) {
		return Object.fromEntries(
			activities.map((activity) => [activity, source?.[activity] == null ? '' : String(source[activity])])
		);
	}

	/** @param {string} value */
	function figure(value) {
		const number = Number(value);
		if (!Number.isFinite(number)) return '—';
		return new Intl.NumberFormat('es-VE', { maximumFractionDigits: 2 }).format(number);
	}
</script>

<Screen
	module="02"
	title="Alícuotas del impuesto minero"
	description="Si cambia la ley, aquí se actualiza el porcentaje de cada actividad. Las declaraciones nuevas usan estos valores."
	ready
>
	<div class="stack">
		{#if data.error}
			<Alert>{data.error}</Alert>
		{:else}
			{#if form?.saved}
				<Alert tone="ok">Alícuotas actualizadas. Las próximas declaraciones usan estos porcentajes.</Alert>
			{/if}
			{#if form?.message}
				<Alert>{form.message}</Alert>
			{/if}

			<section class="summary" aria-label="Porcentajes por actividad">
				{#each activities as activity (activity)}
					<article>
						<p class="kicker">{ACTIVITY_LABELS[activity] ?? activity}</p>
						<p class="figure">{figure(values[activity])}<span>%</span></p>
					</article>
				{/each}
			</section>

			<section class="board">
				<form method="POST" class="editor">
					<p class="kicker">Ley vigente</p>
					<h2>Porcentajes por actividad</h2>
					<p class="hint">
						Cada material de una declaración nueva toma el porcentaje de su actividad. Puede llevar hasta dos decimales.
					</p>
					<div class="rates">
						{#each activities as activity (activity)}
							<label>
								<span>
									<strong>{ACTIVITY_LABELS[activity] ?? activity}</strong>
									<small>{notes[activity]}</small>
								</span>
								<span class="control">
									<input
										name={activity}
										type="number"
										min="0"
										max="100"
										step="0.01"
										required
										inputmode="decimal"
										aria-label="Porcentaje de {ACTIVITY_LABELS[activity] ?? activity}"
										bind:value={values[activity]}
									/>
									<em>%</em>
								</span>
							</label>
						{/each}
					</div>
					<div class="actions">
						<Button>Guardar alícuotas</Button>
					</div>
				</form>

				<aside>
					<p class="kicker">Alcance</p>
					<h2>Solo lo nuevo</h2>
					<ul>
						<li>Una declaración ya presentada conserva la alícuota con la que se calculó.</li>
						<li>El cambio aplica desde el momento en que se guarda.</li>
						<li>El porcentaje válido va de 0 a 100.</li>
					</ul>
				</aside>
			</section>
		{/if}
	</div>
</Screen>

<style>
	.stack {
		display: grid;
		gap: 0.9rem;
	}

	.summary {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 0.75rem;
	}

	.summary article,
	.editor,
	aside {
		border: 1px solid var(--line);
		border-radius: 1.35rem;
		background: var(--surface);
		box-shadow: 0 12px 32px rgb(15 46 34 / 0.05);
	}

	.summary article {
		padding: 1rem 1.05rem 1.05rem;
	}

	.kicker {
		margin: 0;
		color: var(--muted);
		font-size: 0.72rem;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	.figure {
		display: flex;
		align-items: flex-start;
		gap: 0.15rem;
		margin: 0.45rem 0 0;
		font-family: var(--display);
		font-size: clamp(2rem, 3vw, 2.7rem);
		font-weight: 650;
		letter-spacing: -0.05em;
		line-height: 0.95;
	}

	.figure span {
		margin-top: 0.35rem;
		color: var(--wine);
		font-size: 1rem;
		letter-spacing: 0;
	}

	.board {
		display: grid;
		grid-template-columns: minmax(0, 1.5fr) minmax(16rem, 0.7fr);
		gap: 0.9rem;
		align-items: start;
	}

	.editor,
	aside {
		padding: 1.2rem 1.25rem 1.3rem;
	}

	aside {
		background:
			radial-gradient(280px 140px at 100% 0%, rgb(255 255 255 / 0.08), transparent 60%),
			var(--wine-deep);
		color: #fff;
	}

	h2 {
		margin: 0.35rem 0 0;
		font-family: var(--display);
		font-size: 1.55rem;
		letter-spacing: -0.03em;
	}

	.hint {
		margin: 0.45rem 0 0;
		color: var(--muted);
	}

	.rates {
		display: grid;
		gap: 0.7rem;
		margin-top: 1.1rem;
	}

	label {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 8.5rem;
		gap: 1rem;
		align-items: center;
		padding: 0.85rem 0.9rem;
		border: 1px solid var(--line);
		border-left: 4px solid var(--wine);
		border-radius: 1.05rem;
		background: var(--canvas);
	}

	label strong,
	label small {
		display: block;
	}

	label strong {
		font-size: 1rem;
	}

	label small {
		margin-top: 0.2rem;
		color: var(--muted);
		font-size: 0.86rem;
		font-weight: 450;
		line-height: 1.35;
	}

	.control {
		position: relative;
		display: block;
	}

	input {
		width: 100%;
		padding: 0.75rem 1.8rem 0.75rem 0.8rem;
		border: 1px solid var(--line);
		border-radius: 0.85rem;
		background: #fff;
		color: var(--ink);
		font: inherit;
		font-size: 1.15rem;
		font-weight: 700;
		text-align: right;
	}

	input:focus {
		outline: none;
		border-color: var(--wine);
		box-shadow: 0 0 0 4px var(--wine-soft);
	}

	.control em {
		position: absolute;
		top: 50%;
		right: 0.75rem;
		color: var(--wine);
		font-style: normal;
		font-weight: 750;
		transform: translateY(-50%);
	}

	.actions {
		display: flex;
		justify-content: flex-end;
		margin-top: 1rem;
	}

	aside .kicker {
		color: var(--sidebar-muted);
	}

	aside ul {
		display: grid;
		gap: 0.75rem;
		margin: 1rem 0 0;
		padding: 0;
		list-style: none;
	}

	aside li {
		padding-top: 0.75rem;
		border-top: 1px solid rgb(255 255 255 / 0.12);
		line-height: 1.4;
	}

	@media (max-width: 980px) {
		.summary,
		.board {
			grid-template-columns: 1fr 1fr;
		}

		.board {
			grid-template-columns: 1fr;
		}
	}

	@media (max-width: 640px) {
		.summary,
		label {
			grid-template-columns: 1fr;
		}
	}
</style>
