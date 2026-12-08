<script>
	import Alert from '#lib/components/Alert.svelte';
	import Button from '#lib/components/Button.svelte';
	import Screen from '#lib/components/Screen.svelte';

	let { data } = $props();

	const labels = {
		ingreso: 'Ingreso',
		ingreso_fallido: 'Ingreso fallido',
		acceso_denegado: 'Acceso denegado',
		agente_escaneo: 'Agente de escaneo',
		recorrido_directorio: 'Recorrido de directorio',
		inclusion_archivo: 'Inclusión de archivo',
		inyeccion_sql: 'Inyección SQL',
		script_cruzado: 'Script cruzado',
		comando: 'Comando',
		escaneo_panel: 'Escaneo de panel',
		archivo_sensible: 'Archivo sensible'
	};

	const cards = $derived([
		{
			tipo: 'ingreso',
			label: 'Ingresos',
			hint: 'Sesiones que entraron',
			total: data.overview?.ingresos ?? 0,
			tone: 'ok'
		},
		{
			tipo: 'ingreso_fallido',
			label: 'Ingresos fallidos',
			hint: 'Clave o cuenta rechazada',
			total: data.overview?.ingresosFallidos ?? 0,
			tone: 'bad'
		},
		{
			tipo: 'acceso_denegado',
			label: 'Accesos denegados',
			hint: 'Pidió algo que no le toca',
			total: data.overview?.accesosDenegados ?? 0,
			tone: 'wait'
		},
		{
			tipo: '',
			label: 'Sesiones activas',
			hint: 'Ahora mismo, sin el filtro de fechas',
			total: data.overview?.sesionesActivas ?? 0,
			tone: 'live',
			fixed: true
		}
	]);

	const attention = $derived(
		(data.overview?.ingresosFallidos ?? 0) + (data.overview?.accesosDenegados ?? 0)
	);

	const alertas = $derived(data.overview?.alertas ?? []);

	const rangeLabel = $derived.by(() => {
		if (data.from && data.to) return `${data.from} → ${data.to}`;
		if (data.from) return `Desde ${data.from}`;
		if (data.to) return `Hasta ${data.to}`;
		return 'Todo el historial';
	});

	let selected = $state(null);

	/** @param {string | null | undefined} value */
	function when(value) {
		if (!value) return '—';
		return new Intl.DateTimeFormat('es-VE', { dateStyle: 'short', timeStyle: 'short' }).format(
			new Date(value)
		);
	}

	/** @param {string} tipo */
	function tone(tipo) {
		if (tipo === 'ingreso') return 'ok';
		if (tipo === 'acceso_denegado' || tipo === 'agente_escaneo' || tipo === 'escaneo_panel') return 'wait';
		if (!tipo) return '';
		return 'bad';
	}

	/** @param {Record<string, string>} extra */
	function hrefFor(extra) {
		const params = new URLSearchParams(data.query);
		for (const [key, value] of Object.entries(extra)) {
			if (value) params.set(key, value);
			else params.delete(key);
		}
		const query = params.toString();
		return query ? `?${query}` : '?';
	}

	/** @param {SubmitEvent} event */
	function dropEmptyDates(event) {
		const form = /** @type {HTMLFormElement} */ (event.currentTarget);
		for (const input of form.querySelectorAll('input[type="date"]')) {
			if (!input.value) input.disabled = true;
		}
	}

	/** @param {KeyboardEvent} event */
	function onKey(event) {
		if (event.key === 'Escape') selected = null;
	}
</script>

<svelte:window onkeydown={onKey} />

<Screen
	module="07"
	title="Auditoría de seguridad"
	description="Ingresos, rechazos y rutas sospechosas. Esta pantalla solo mira: no bloquea las peticiones."
	ready
>
	{#if data.error}
		<Alert>{data.error}</Alert>
	{:else}
		<div class="stack">
			<section class="summary" aria-label="Resumen de seguridad">
				<article class="lead">
					<p class="kicker">Para revisar</p>
					<p class="figure">{attention}</p>
					<p class="caption">Fallos de ingreso y accesos denegados. {rangeLabel}.</p>
				</article>
				{#each cards as card (card.label)}
					<a
						class="metric {card.tone}"
						class:active={!card.fixed && data.tipo === card.tipo}
						href={card.fixed ? '/auditoria/seguridad' : hrefFor({ tipo: card.tipo })}
					>
						<span class="kicker">{card.label}</span>
						<strong>{card.total}</strong>
						<small>{card.hint}</small>
					</a>
				{/each}
			</section>

			<section class="bar">
				<form class="filter" method="GET" onsubmit={dropEmptyDates}>
					{#if data.tipo}<input type="hidden" name="tipo" value={data.tipo} />{/if}
					{#if data.ip}<input type="hidden" name="ip" value={data.ip} />{/if}
					<label>
						Desde
						<input type="date" name="from" value={data.from} />
					</label>
					<label>
						Hasta
						<input type="date" name="to" value={data.to} />
					</label>
					<Button>Aplicar fechas</Button>
				</form>
				<div class="chips">
					{#if data.tipo}
						<a class="chip" href={hrefFor({ tipo: '' })}>{labels[data.tipo] ?? data.tipo} · quitar</a>
					{/if}
					{#if data.ip}
						<a class="chip" href={hrefFor({ ip: '' })}>{data.ip} · quitar</a>
					{/if}
					<p class="count">
						{data.eventos.length === 1 ? '1 evento' : `${data.eventos.length} eventos`}
					</p>
				</div>
			</section>

			<section class="panel">
				<div class="panel-head">
					<div>
						<p class="kicker">Alertas</p>
						<h2>Lo que no fue un ingreso correcto</h2>
					</div>
					<p class="aside-note">Las 30 más recientes. No usan el filtro de fechas.</p>
				</div>
				{#if alertas.length === 0}
					<p class="quiet">No hay alertas.</p>
				{:else}
					<ul class="alerts">
						{#each alertas as alert (alert.id)}
							<li>
								<button type="button" class="alert {tone(alert.tipo)}" onclick={() => (selected = alert)}>
									<span class="pill {tone(alert.tipo)}">{labels[alert.tipo] ?? alert.tipo}</span>
									<span class="alert-copy">
										<strong>{alert.mensaje}</strong>
										<small>
											{when(alert.hasta)} · {alert.usuario}
											· {alert.ip ?? 'sin IP'}{alert.cantidad > 1 ? ` · ${alert.cantidad} veces` : ''}
										</small>
									</span>
								</button>
							</li>
						{/each}
					</ul>
				{/if}
			</section>

			<section class="panel">
				<div class="panel-head">
					<div>
						<p class="kicker">Eventos</p>
						<h2>{data.tipo ? (labels[data.tipo] ?? data.tipo) : 'Todo lo registrado'}</h2>
					</div>
					<p class="aside-note">Hasta 200, del más reciente al más antiguo. Pulsa una fila para ver el detalle.</p>
				</div>
				{#if data.eventos.length === 0}
					<p class="quiet">No hay eventos con ese filtro.</p>
				{:else}
					<div class="table-wrap">
						<table>
							<thead>
								<tr>
									<th>Fecha</th>
									<th>Tipo</th>
									<th>Usuario</th>
									<th>IP</th>
									<th>Mensaje</th>
								</tr>
							</thead>
							<tbody>
								{#each data.eventos as event (event.id)}
									<tr class={tone(event.tipo)}>
										<td class="when">{when(event.hasta)}</td>
										<td>
											<button type="button" class="type" onclick={() => (selected = event)}>
												{labels[event.tipo] ?? event.tipo}
											</button>
										</td>
										<td>{event.usuario}</td>
										<td>
											{#if event.ip}
												<a class="ip" href={hrefFor({ ip: event.ip })}>{event.ip}</a>
											{:else}
												—
											{/if}
										</td>
										<td class="message">{event.mensaje}</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
			</section>
		</div>
	{/if}
</Screen>

{#if selected}
	<div class="backdrop" role="presentation" onclick={() => (selected = null)}></div>
	<aside role="dialog" aria-modal="true" aria-label={labels[selected.tipo] ?? selected.tipo}>
		<header>
			<div>
				<p class="kicker">Detalle</p>
				<h2>{labels[selected.tipo] ?? selected.tipo}</h2>
			</div>
			<button type="button" class="close" onclick={() => (selected = null)}>Cerrar</button>
		</header>
		<p class="lead-text">{selected.mensaje}</p>
		<dl>
			<div><dt>Fecha</dt><dd>{when(selected.hasta)}</dd></div>
			<div><dt>Usuario</dt><dd>{selected.usuario}</dd></div>
			<div><dt>Recurso</dt><dd>{selected.recurso || selected.ruta || '—'}</dd></div>
			<div><dt>IP</dt><dd>{selected.ip || '—'}</dd></div>
			<div><dt>Equipo</dt><dd>{selected.equipo}</dd></div>
			<div><dt>Petición</dt><dd>{selected.metodo || '—'} {selected.url || ''}</dd></div>
			<div><dt>Agente</dt><dd>{selected.agente || '—'}</dd></div>
			{#if selected.cantidad > 1}
				<div><dt>Veces</dt><dd>{selected.cantidad}</dd></div>
			{/if}
		</dl>
		{#if selected.datos && Object.keys(selected.datos).length > 0}
			<p class="kicker">Datos</p>
			<pre>{JSON.stringify(selected.datos, null, 2)}</pre>
		{/if}
	</aside>
{/if}

<style>
	.stack {
		display: grid;
		gap: 0.9rem;
	}

	.summary {
		display: grid;
		grid-template-columns: 1.15fr repeat(4, 1fr);
		overflow: hidden;
		border: 1px solid var(--line);
		border-radius: 1.5rem;
		background: var(--surface);
		box-shadow: 0 12px 32px rgb(15 46 34 / 0.06);
	}

	.lead,
	.metric {
		display: grid;
		align-content: end;
		gap: 0.25rem;
		min-height: 9.2rem;
		padding: 1.1rem 1.1rem 1.15rem;
	}

	.lead {
		background:
			radial-gradient(280px 140px at 0% 0%, rgb(255 255 255 / 0.08), transparent 62%),
			var(--wine-deep);
		color: #fff;
	}

	.lead .kicker,
	.lead .caption {
		color: var(--sidebar-muted);
	}

	.figure,
	.metric strong {
		margin: 0.1rem 0 0;
		font-family: var(--display);
		font-weight: 650;
		letter-spacing: -0.05em;
		line-height: 0.95;
	}

	.figure {
		font-size: clamp(2.2rem, 4vw, 3.1rem);
	}

	.caption,
	.metric small,
	.aside-note,
	.quiet {
		margin: 0;
		color: var(--muted);
		font-size: 0.86rem;
	}

	.metric {
		border-left: 1px solid var(--line);
		color: inherit;
		text-decoration: none;
	}

	.metric strong {
		font-size: clamp(1.6rem, 2.4vw, 2.15rem);
	}

	.metric.ok strong {
		color: var(--ok);
	}

	.metric.bad strong {
		color: var(--danger);
	}

	.metric.wait strong {
		color: var(--warning);
	}

	.metric.live strong {
		color: var(--wine-dark);
	}

	.metric.active {
		background: var(--wine-soft);
	}

	.metric:hover {
		background: var(--canvas);
	}

	.metric.active:hover {
		background: var(--wine-soft);
	}

	.kicker {
		margin: 0;
		color: var(--muted);
		font-size: 0.72rem;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	.bar {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		justify-content: space-between;
		gap: 0.85rem;
		padding: 1rem 1.05rem;
		border: 1px solid var(--line);
		border-radius: 1.35rem;
		background: var(--surface);
		box-shadow: 0 12px 32px rgb(15 46 34 / 0.04);
	}

	.filter {
		display: grid;
		grid-template-columns: 11rem 11rem auto;
		gap: 0.75rem;
		align-items: end;
	}

	label {
		display: grid;
		gap: 0.3rem;
		color: var(--muted);
		font-size: 0.72rem;
		font-weight: 700;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	input[type='date'] {
		min-height: 2.8rem;
		padding: 0.45rem 0.7rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: #fff;
		color: var(--ink);
	}

	.chips {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.45rem;
	}

	.chip,
	.count {
		margin: 0;
		padding: 0.4rem 0.75rem;
		border-radius: 999px;
		font-size: 0.82rem;
		font-weight: 700;
	}

	.chip {
		background: var(--canvas);
		color: var(--ink);
		text-decoration: none;
	}

	.count {
		background: var(--wine-soft);
		color: var(--wine-dark);
	}

	.panel {
		display: grid;
		gap: 0.85rem;
		padding: 1.1rem 1.15rem 1.15rem;
		border: 1px solid var(--line);
		border-radius: 1.45rem;
		background: var(--surface);
		box-shadow: 0 12px 32px rgb(15 46 34 / 0.05);
	}

	.panel-head {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		align-items: end;
	}

	.panel h2 {
		margin: 0.2rem 0 0;
		font-size: 1.45rem;
	}

	.aside-note {
		max-width: 18rem;
		text-align: right;
	}

	.quiet {
		padding: 0.4rem 0 0.2rem;
	}

	.alerts {
		display: grid;
		gap: 0.55rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.alert {
		display: flex;
		align-items: start;
		gap: 0.8rem;
		width: 100%;
		padding: 0.8rem 0.9rem;
		border: 1px solid var(--line);
		border-left: 4px solid var(--danger);
		border-radius: 1rem;
		background: var(--canvas);
		color: inherit;
		text-align: left;
		cursor: pointer;
	}

	.alert.wait {
		border-left-color: var(--warning);
	}

	.alert.ok {
		border-left-color: var(--ok);
	}

	.alert-copy {
		display: grid;
		gap: 0.15rem;
		min-width: 0;
	}

	.alert-copy strong {
		font-weight: 650;
	}

	.alert-copy small {
		color: var(--muted);
	}

	.pill {
		display: inline-flex;
		flex: none;
		padding: 0.28rem 0.65rem;
		border-radius: 999px;
		background: var(--danger-soft);
		color: var(--danger);
		font-size: 0.75rem;
		font-weight: 700;
		white-space: nowrap;
	}

	.pill.wait {
		background: var(--warning-soft);
		color: var(--warning);
	}

	.pill.ok {
		background: var(--ok-soft);
		color: var(--ok);
	}

	.table-wrap {
		overflow-x: auto;
	}

	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.92rem;
	}

	th,
	td {
		padding: 0.7rem 0.65rem;
		border-bottom: 1px solid var(--line);
		text-align: left;
		vertical-align: top;
	}

	th {
		color: var(--muted);
		font-size: 0.72rem;
		font-weight: 700;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	tbody tr.bad {
		background: rgb(180 35 24 / 0.04);
	}

	tbody tr.wait {
		background: rgb(154 103 0 / 0.05);
	}

	.when {
		white-space: nowrap;
		color: var(--muted);
	}

	.message {
		max-width: 28rem;
	}

	.type,
	.close {
		border: 0;
		background: transparent;
		color: var(--wine-dark);
		font-weight: 700;
		cursor: pointer;
	}

	.type {
		padding: 0;
		text-align: left;
	}

	.ip {
		font-variant-numeric: tabular-nums;
		text-decoration: none;
	}

	.backdrop {
		position: fixed;
		inset: 0;
		z-index: 4;
		background: rgb(15 46 34 / 0.42);
	}

	aside {
		position: fixed;
		top: 0;
		right: 0;
		z-index: 5;
		display: grid;
		align-content: start;
		gap: 0.35rem;
		width: min(28rem, 100vw);
		height: 100vh;
		overflow: auto;
		padding: 1.25rem 1.3rem 2rem;
		background: var(--surface);
		box-shadow: -18px 0 40px rgb(15 46 34 / 0.16);
	}

	aside header {
		display: flex;
		justify-content: space-between;
		align-items: start;
		gap: 1rem;
	}

	aside h2 {
		margin: 0.15rem 0 0;
		font-size: 1.6rem;
	}

	.lead-text {
		margin: 0.35rem 0 0.8rem;
		font-size: 1.02rem;
	}

	dl {
		display: grid;
		gap: 0.7rem;
		margin: 0;
	}

	dl div {
		padding-bottom: 0.7rem;
		border-bottom: 1px solid var(--line);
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
		overflow-wrap: anywhere;
	}

	pre {
		margin: 0.45rem 0 0;
		padding: 0.85rem 0.9rem;
		overflow: auto;
		border-radius: 1rem;
		background: var(--canvas);
		white-space: pre-wrap;
		font-size: 0.78rem;
	}

	@media (max-width: 1100px) {
		.summary {
			grid-template-columns: 1fr 1fr;
		}

		.lead {
			grid-column: 1 / -1;
		}

		.metric {
			border-top: 1px solid var(--line);
			border-left: 0;
		}

		.metric:nth-child(odd) {
			border-left: 1px solid var(--line);
		}
	}

	@media (max-width: 720px) {
		.summary,
		.filter {
			grid-template-columns: 1fr;
		}

		.metric,
		.metric:nth-child(odd) {
			border-left: 0;
		}

		.panel-head {
			display: grid;
		}

		.aside-note {
			max-width: none;
			text-align: left;
		}

		.alert {
			display: grid;
		}
	}
</style>
