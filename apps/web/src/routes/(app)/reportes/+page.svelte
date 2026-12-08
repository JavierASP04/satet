<script>
	import Alert from '#lib/components/Alert.svelte';
	import ExchangeDesk from '#lib/components/ExchangeDesk.svelte';
	import Screen from '#lib/components/Screen.svelte';
	import { formatVedText } from '#lib/payments.js';

	let { data } = $props();

	const summary = $derived(data.summary);

	const grains = [
		{ value: 'hour', label: 'Hora' },
		{ value: 'day', label: 'Día' },
		{ value: 'week', label: 'Semana' },
		{ value: 'fortnight', label: 'Quincena' },
		{ value: 'month', label: 'Mes' },
		{ value: 'year', label: 'Año' }
	];

	const colors = {
		MINERO: '#1f6b45',
		UN_POR_MIL: '#c47b45',
		TIMBRE_FISCAL: '#1a6b7a'
	};

	/** @param {string | number | null | undefined} value */
	function cents(value) {
		const text = String(value ?? '0').trim();
		const negative = text.startsWith('-');
		const [whole, frac = ''] = text.replace('-', '').split('.');
		return (negative ? -1 : 1) * (Number(whole || 0) * 100 + Number((frac + '00').slice(0, 2)));
	}

	/** @param {string | number | null | undefined} value */
	function plain(value) {
		return formatVedText(value).replace(' VES', '');
	}

	/** @param {string | number | null | undefined} value */
	function shareRatio(value) {
		const total = cents(summary?.totalVed);
		if (total <= 0) return 0;
		return (cents(value) / total) * 100;
	}

	/** @param {string | number | null | undefined} value */
	function share(value) {
		return `${shareRatio(value).toFixed(1).replace('.', ',')} %`;
	}

	/** @param {number} value */
	function count(value) {
		return new Intl.NumberFormat('es-VE').format(value ?? 0);
	}

	/** @param {string} iso */
	function calendar(iso) {
		const [year, month, day] = String(iso).split('-').map(Number);
		if (!year || !month || !day) return iso;
		return new Intl.DateTimeFormat('es-VE', {
			day: 'numeric',
			month: 'short',
			year: 'numeric',
			timeZone: 'UTC'
		}).format(new Date(Date.UTC(year, month - 1, day)));
	}

	/** @param {string} value */
	function monthName(value) {
		const [year, month] = String(value).split('-').map(Number);
		if (!year || !month) return value;
		const label = new Intl.DateTimeFormat('es-VE', {
			month: 'long',
			year: 'numeric',
			timeZone: 'UTC'
		}).format(new Date(Date.UTC(year, month - 1, 1)));
		return label.charAt(0).toUpperCase() + label.slice(1);
	}

	/**
	 * @param {string} value
	 * @param {string} grain
	 */
	function periodName(value, grain) {
		if (grain === 'hour') {
			const [date, hour = ''] = String(value).split(' ');
			return `${calendar(date)} · ${hour.slice(0, 5)}`;
		}
		if (grain === 'day') return calendar(value);
		if (grain === 'week') {
			const match = String(value).match(/^(\d{4})-W(\d{2})$/);
			return match ? `Semana ${Number(match[2])} de ${match[1]}` : value;
		}
		if (grain === 'fortnight') {
			const match = String(value).match(/^(\d{4})-(\d{2})-([12])Q$/);
			if (!match) return value;
			const name = monthName(`${match[1]}-${match[2]}`);
			return match[3] === '1' ? `1.ª quincena de ${name}` : `2.ª quincena de ${name}`;
		}
		if (grain === 'year') return value;
		return monthName(value);
	}

	/**
	 * @param {string} value
	 * @param {string} grain
	 */
	function periodTick(value, grain) {
		if (grain === 'hour') return String(value).slice(11, 16) || value;
		if (grain === 'day') {
			const [year, month, day] = String(value).split('-').map(Number);
			if (!year || !month || !day) return value;
			return new Intl.DateTimeFormat('es-VE', {
				day: 'numeric',
				month: 'short',
				timeZone: 'UTC'
			})
				.format(new Date(Date.UTC(year, month - 1, day)))
				.replace('.', '');
		}
		if (grain === 'week') return String(value).replace(/^\d{4}-W/, 'S');
		if (grain === 'fortnight') return String(value).replace('-1Q', ' · 1Q').replace('-2Q', ' · 2Q').slice(5);
		if (grain === 'year') return value;
		const [year, month] = String(value).split('-').map(Number);
		if (!year || !month) return value;
		const short = new Intl.DateTimeFormat('es-VE', { month: 'short', timeZone: 'UTC' }).format(
			new Date(Date.UTC(year, month - 1, 1))
		);
		return short.replace('.', '');
	}

	const grain = $derived(summary?.grain || 'month');
	const grainLabel = $derived(grains.find((item) => item.value === grain)?.label ?? 'Mes');
	const periods = $derived(summary?.buckets ?? []);
	const leader = $derived.by(() => {
		const branches = summary?.byBranch ?? [];
		return [...branches].sort((left, right) => cents(right.totalVed) - cents(left.totalVed))[0] ?? null;
	});
	const peak = $derived(Math.max(1, ...periods.map((period) => cents(period.totalVed))));

	/** @param {number} value */
	function scale(value) {
		return new Intl.NumberFormat('es-VE', { maximumFractionDigits: 0 }).format(value / 100);
	}

	const ring = $derived.by(() => {
		const radius = 52;
		const circ = 2 * Math.PI * radius;
		const total = cents(summary?.totalVed);
		let cursor = 0;
		const slices = (summary?.byBranch ?? []).map((branch) => {
			const ratio = total > 0 ? cents(branch.totalVed) / total : 0;
			const length = ratio * circ;
			const slice = {
				taxType: branch.taxType,
				length,
				rest: Math.max(circ - length, 0),
				offset: cursor
			};
			cursor += length;
			return slice;
		});
		return { radius, circ, slices };
	});

	const rangeText = $derived.by(() => {
		if (!summary) return '';
		const from = summary.from ? calendar(summary.from) : '';
		const to = summary.to ? calendar(summary.to) : '';
		if (from && to) return `Del ${from} al ${to}`;
		if (from) return `Desde el ${from}`;
		if (to) return `Hasta el ${to}`;
		return 'Todo el historial';
	});

	/**
	 * @param {string} nextGrain
	 */
	function downloadQuery(nextGrain) {
		const params = new URLSearchParams();
		params.set('grain', nextGrain);
		if (summary?.from) params.set('from', summary.from);
		if (summary?.to) params.set('to', summary.to);
		return `?${params}`;
	}
</script>

<Screen
	module="07"
	title="Dashboard"
	description="Lo recaudado en bolívares. Solo cuentan los pagos que tesorería ya verificó."
	ready
>
	<div class="stack">
		{#if data.error}
			<Alert>{data.error}</Alert>
		{:else if summary}
			<section class="hero">
				<div class="total">
					<p class="kicker">Recaudado · {rangeText}</p>
					<p class="amount">{plain(summary.totalVed)}</p>
					<p class="unit">{summary.currency || 'VES'}</p>
					<p class="hint">
						{#if leader && cents(summary.totalVed) > 0}
							{leader.label} aporta {share(leader.totalVed)}.
						{:else}
							Todavía no hay pagos verificados en este corte.
						{/if}
						El pendiente y el rechazado no entran. La fecha es la de Caracas, al conciliar.
					</p>
				</div>
					<form
						class="toolbar"
						method="GET"
						onsubmit={(event) => {
							const form = event.currentTarget;
							for (const name of ['from', 'to']) {
								const field = form.elements.namedItem(name);
								if (field instanceof HTMLInputElement && !field.value) field.disabled = true;
							}
						}}
					>
					<p>Ver por</p>
					<div class="grains">
						{#each grains as item (item.value)}
							<button type="submit" name="grain" value={item.value} class:on={item.value === grain}>
								{item.label}
							</button>
						{/each}
					</div>
					<div class="dates">
						<label>
							Desde
							<input type="date" name="from" value={summary.from ?? ''} />
						</label>
						<label>
							Hasta
							<input type="date" name="to" value={summary.to ?? ''} />
						</label>
					</div>
					<button type="submit" class="apply" name="grain" value={grain}>Aplicar fechas</button>
				</form>
			</section>

			<section class="branches" aria-label="Recaudación por ramo">
				{#each summary.byBranch as branch (branch.taxType)}
					<article style:--branch={colors[branch.taxType] ?? '#5c6b62'}>
						<p>{branch.label}</p>
						<strong>{formatVedText(branch.totalVed)}</strong>
						<span>{share(branch.totalVed)} del total</span>
						<div class="sharebar" aria-hidden="true">
							<i
								style:width="{Math.max(shareRatio(branch.totalVed), cents(branch.totalVed) > 0 ? 2.4 : 0)}%"
								style:min-width={cents(branch.totalVed) > 0 ? '0.7rem' : '0'}
							></i>
						</div>
					</article>
				{/each}
			</section>

			{#if summary.stamps}
				<section class="stamps" aria-label="Timbres fiscales">
					<div>
						<p class="kicker">Timbres</p>
						<h2>Venta de timbres fiscales</h2>
						<p>Cada timbre dura {summary.stamps.validityDays} días. Esta cuenta es solo de timbres.</p>
					</div>
					<ul>
						<li>
							<span>Vendidos</span>
							<strong>{count(summary.stamps.stampsSold)}</strong>
						</li>
						<li>
							<span>Contribuyentes</span>
							<strong>{count(summary.stamps.usersServed)}</strong>
						</li>
						<li>
							<span>Recaudado</span>
							<strong>{plain(summary.stamps.amountCollectedVed)}</strong>
						</li>
					</ul>
				</section>
			{/if}

			<section class="charts">
				<article class="panel">
					<header>
						<h2>De dónde sale</h2>
						<p>Cada ramo sobre el total verificado de este corte.</p>
					</header>
					<div class="compose">
						<svg class="ring" viewBox="0 0 140 140" role="img" aria-label="Reparto de la recaudación por ramo">
							<g transform="rotate(-90 70 70)">
								<circle cx="70" cy="70" r={ring.radius} fill="none" stroke="#e7eee9" stroke-width="14" />
								{#each ring.slices as slice (slice.taxType)}
									{#if slice.length > 0.4}
										<circle
											cx="70"
											cy="70"
											r={ring.radius}
											fill="none"
											stroke={colors[slice.taxType] ?? '#5c6b62'}
											stroke-width="14"
											stroke-dasharray="{slice.length} {slice.rest}"
											stroke-dashoffset={-slice.offset}
										/>
									{/if}
								{/each}
							</g>
							<text class="ring-total" x="70" y="68" text-anchor="middle">{plain(summary.totalVed)}</text>
							<text class="ring-unit" x="70" y="86" text-anchor="middle">VES</text>
						</svg>
						<ul class="meters">
							{#each summary.byBranch as branch (branch.taxType)}
								<li>
									<div class="meter-top">
										<span><i style:background={colors[branch.taxType] ?? '#5c6b62'}></i>{branch.label}</span>
										<strong>{plain(branch.totalVed)}</strong>
									</div>
									<div class="meter" aria-hidden="true">
										<b
											style:width="{Math.max(shareRatio(branch.totalVed), cents(branch.totalVed) > 0 ? 1.8 : 0)}%"
											style:min-width={cents(branch.totalVed) > 0 ? '0.55rem' : '0'}
											style:background={colors[branch.taxType] ?? '#5c6b62'}
										></b>
									</div>
									<small>{share(branch.totalVed)} del total</small>
								</li>
							{/each}
						</ul>
					</div>
				</article>

				<article class="panel">
					<header>
						<h2>Por {grainLabel.toLowerCase()}</h2>
						<p>La altura es el total verificado. El color reparte ese total entre los ramos.</p>
					</header>
					{#if periods.length === 0}
						<p class="empty">En este corte no hay pagos verificados.</p>
					{:else}
						<div class="chart">
							<div class="axis" aria-hidden="true">
								<span>{scale(peak)}</span>
								<span>{scale(peak / 2)}</span>
								<span>0</span>
							</div>
							<div class="series">
								<div class="guides" aria-hidden="true"><span></span><span></span><span></span></div>
								<div class="plot" role="img" aria-label="Recaudación verificada por {grainLabel}">
									{#each periods as period (period.label)}
										<div class="column">
											<strong class="bar-value">{scale(cents(period.totalVed))}</strong>
											<div class="track">
												<span class="spacer" style:flex-grow={Math.max(peak - cents(period.totalVed), 0)} aria-hidden="true"></span>
												<div
													class="bar"
													style:flex-grow={Math.max(cents(period.totalVed), 0)}
													style:min-height={cents(period.totalVed) > 0 ? '6px' : '0'}
												>
													{#each period.byBranch as branch (branch.taxType)}
														{#if cents(branch.totalVed) > 0}
															<span
																style:flex={cents(branch.totalVed)}
																style:background={colors[branch.taxType] ?? '#5c6b62'}
																title="{periodName(period.label, grain)}. {branch.label}: {formatVedText(branch.totalVed)}"
															></span>
														{/if}
													{/each}
												</div>
											</div>
											<small>{periodTick(period.label, grain)}</small>
										</div>
									{/each}
								</div>
							</div>
						</div>
						<ul class="legend">
							{#each summary.byBranch as branch (branch.taxType)}
								<li><i style:background={colors[branch.taxType] ?? '#5c6b62'}></i>{branch.label}</li>
							{/each}
						</ul>
					{/if}
				</article>
			</section>

			<section class="panel">
				<header>
					<h2>Detalle por {grainLabel.toLowerCase()}</h2>
					<p>Montos en bolívares. La parte es sobre el total de este corte.</p>
				</header>
				{#if periods.length === 0}
					<p class="empty">No hay filas para mostrar.</p>
				{:else}
					<div class="table-wrap">
						<table>
							<thead>
								<tr>
									<th>Período</th>
									{#each summary.byBranch as branch (branch.taxType)}
										<th>{branch.label}</th>
									{/each}
									<th>Total</th>
									<th>Parte</th>
								</tr>
							</thead>
							<tbody>
								{#each periods as period (period.label)}
									<tr>
										<th>{periodName(period.label, grain)}</th>
										{#each period.byBranch as branch (branch.taxType)}
											<td data-label={branch.label}>{plain(branch.totalVed)}</td>
										{/each}
										<td class="sum" data-label="Total">{plain(period.totalVed)}</td>
										<td data-label="Parte">{share(period.totalVed)}</td>
									</tr>
								{/each}
							</tbody>
							<tfoot>
								<tr>
									<th>Total</th>
									{#each summary.byBranch as branch (branch.taxType)}
										<td data-label={branch.label}>{plain(branch.totalVed)}</td>
									{/each}
									<td class="sum" data-label="Total">{plain(summary.totalVed)}</td>
									<td data-label="Parte">100 %</td>
								</tr>
							</tfoot>
						</table>
					</div>
				{/if}
			</section>

			<section class="downloads">
				<article class="now">
					<header>
						<p class="kicker">Descargar este corte</p>
						<h2>{grainLabel}</h2>
						<p>{rangeText}, agrupado por {grainLabel.toLowerCase()}. Si eliges fechas arriba, el archivo las respeta.</p>
					</header>
					<div class="tiles">
						<a class="tile income" href="/reportes/excel{downloadQuery(grain)}">
							<span class="badge">Excel</span>
							<strong>Recaudación</strong>
							<small>Un renglón por pago: RIF, ramo, referencia, bancos y monto.</small>
							<em>Descargar</em>
						</a>
						<a class="tile income" href="/reportes/pdf{downloadQuery(grain)}">
							<span class="badge">PDF</span>
							<strong>Recaudación</strong>
							<small>Informe del corte: total, ramos y cada período.</small>
							<em>Descargar</em>
						</a>
						<a class="tile stamp" href="/reportes/timbres/excel{downloadQuery(grain)}">
							<span class="badge">Excel</span>
							<strong>Timbres</strong>
							<small>Un renglón por timbre: código, contribuyente y monto.</small>
							<em>Descargar</em>
						</a>
						<a class="tile stamp" href="/reportes/timbres/pdf{downloadQuery(grain)}">
							<span class="badge">PDF</span>
							<strong>Timbres</strong>
							<small>Vendidos, contribuyentes atendidos y lo recaudado.</small>
							<em>Descargar</em>
						</a>
					</div>
				</article>
				<article class="others">
					<header>
						<h2>Otros cortes</h2>
						<p>Las mismas fechas, con otra agrupación.</p>
					</header>
					<div class="cuts">
						<div class="cuts-head">
							<span></span>
							<span>Recaudación</span>
							<span>Timbres</span>
						</div>
						{#each grains.filter((item) => item.value !== grain) as item (item.value)}
							<div class="cut">
								<strong>{item.label}</strong>
								<span class="pair">
									<span class="pair-label">Recaudación</span>
									<a href="/reportes/excel{downloadQuery(item.value)}">Excel</a>
									<a href="/reportes/pdf{downloadQuery(item.value)}">PDF</a>
								</span>
								<span class="pair">
									<span class="pair-label">Timbres</span>
									<a href="/reportes/timbres/excel{downloadQuery(item.value)}">Excel</a>
									<a href="/reportes/timbres/pdf{downloadQuery(item.value)}">PDF</a>
								</span>
							</div>
						{/each}
					</div>
				</article>
			</section>
		{/if}

		<ExchangeDesk rates={data.rates ?? []} role={data.user?.role ?? ''} showLinks={false} />
	</div>
</Screen>

<style>
	.stack {
		display: grid;
		gap: 0.9rem;
		min-width: 0;
	}

	.stack > * {
		min-width: 0;
	}

	.hero,
	.branches,
	.stamps,
	.panel,
	.charts,
	.downloads {
		border: 1px solid var(--line);
		border-radius: 1.35rem;
		background: var(--surface);
		box-shadow: 0 12px 32px rgb(15 46 34 / 0.05);
	}

	.hero {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr));
		overflow: clip;
	}

	.total {
		display: grid;
		align-content: end;
		gap: 0.35rem;
		min-width: 0;
		min-height: 16rem;
		padding: 1.4rem 1.45rem 1.35rem;
		background:
			radial-gradient(420px 180px at 0% 0%, rgb(255 255 255 / 0.1), transparent 62%),
			var(--wine-deep);
		color: #fff;
	}

	.kicker,
	.unit,
	.toolbar p,
	.stamps p,
	.panel header p,
	.downloads p,
	.empty,
	.hint {
		margin: 0;
	}

	.kicker,
	.unit {
		color: var(--sidebar-muted);
		font-size: 0.72rem;
		font-weight: 750;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	.amount {
		margin: 0.15rem 0 0;
		max-width: 100%;
		font-family: var(--display);
		font-size: clamp(1.85rem, 8vw, 3.8rem);
		font-weight: 650;
		letter-spacing: -0.055em;
		line-height: 0.92;
		overflow-wrap: anywhere;
	}

	.hint,
	.stamps p,
	.panel header p,
	.downloads p,
	.empty {
		color: var(--muted);
	}

	.hint {
		max-width: 36rem;
		margin-top: 0.45rem;
		color: var(--sidebar-muted);
	}

	.toolbar {
		display: grid;
		align-content: center;
		gap: 0.7rem;
		min-width: 0;
		padding: 1.2rem 1.25rem;
	}

	.toolbar p {
		font-size: 0.78rem;
		font-weight: 750;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--muted);
	}

	.grains {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
	}

	.grains button,
	.apply,
	.cut a {
		border: 1px solid var(--line);
		border-radius: 999px;
		background: #fff;
		color: var(--ink);
		font: inherit;
		font-size: 0.86rem;
		font-weight: 700;
		text-decoration: none;
		cursor: pointer;
	}

	.grains button,
	.apply {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-height: 2.55rem;
		padding: 0.4rem 0.75rem;
	}

	.grains button {
		flex: 1 1 5.4rem;
	}

	.grains button.on,
	.apply {
		justify-self: start;
		border-color: transparent;
		background: var(--wine);
		color: #fff;
	}

	.dates {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 9.5rem), 1fr));
		gap: 0.65rem;
		min-width: 0;
	}

	.toolbar label {
		display: grid;
		gap: 0.25rem;
		min-width: 0;
		font-size: 0.78rem;
		font-weight: 700;
		color: var(--muted);
	}

	.toolbar input {
		width: 100%;
		min-width: 0;
		padding: 0.55rem 0.7rem;
		border: 1px solid var(--line);
		border-radius: 0.75rem;
		font: inherit;
	}

	.branches {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.75rem;
		padding: 0;
		background: transparent;
		border: 0;
		box-shadow: none;
	}

	.branches article,
	.stamps,
	.panel,
	.downloads article {
		min-width: 0;
		padding: 1rem 1.05rem 1.05rem;
		border: 1px solid var(--line);
		border-radius: 1.2rem;
		background: var(--surface);
	}

	.branches p,
	.branches span,
	.stamps li span {
		margin: 0;
		color: var(--muted);
		font-size: 0.82rem;
	}

	.branches strong,
	.stamps li strong {
		display: block;
		margin-top: 0.25rem;
		font-family: var(--display);
		font-size: clamp(1.15rem, 3.4vw, 1.45rem);
		letter-spacing: -0.04em;
		overflow-wrap: anywhere;
	}

	.sharebar,
	.meter {
		overflow: hidden;
		border-radius: 999px;
		background: var(--canvas);
	}

	.sharebar {
		height: 0.42rem;
		margin-top: 0.8rem;
	}

	.sharebar i,
	.meter b {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: var(--branch);
	}

	.stamps {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
		gap: 1rem;
		align-items: center;
		min-width: 0;
	}

	.stamps h2,
	.panel h2,
	.downloads h2 {
		margin: 0.2rem 0 0;
		font-size: 1.45rem;
	}

	.stamps ul {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr));
		gap: 0.6rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.stamps li {
		padding: 0.85rem 0.9rem;
		border-radius: 1rem;
		background: var(--canvas);
	}

	.panel header,
	.downloads header {
		display: grid;
		gap: 0.25rem;
	}

	.charts,
	.downloads {
		display: grid;
		gap: 0.75rem;
		padding: 0;
		background: transparent;
		border: 0;
		box-shadow: none;
	}

	.charts {
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 23rem), 1fr));
	}

	.compose {
		display: grid;
		grid-template-columns: minmax(0, 9.2rem) minmax(0, 1fr);
		gap: 0.85rem 1rem;
		align-items: center;
		margin-top: 0.9rem;
		min-width: 0;
	}

	.ring {
		width: 100%;
		height: auto;
	}

	.ring-total {
		fill: var(--ink);
		font-family: var(--display);
		font-size: 11px;
		font-weight: 650;
	}

	.ring-unit {
		fill: var(--muted);
		font-size: 10px;
		font-weight: 750;
		letter-spacing: 0.08em;
	}

	.meters {
		display: grid;
		gap: 0.75rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.meter-top {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0.25rem 0.6rem;
		align-items: baseline;
		min-width: 0;
	}

	.meter-top span {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		font-weight: 750;
	}

	.meter-top i {
		width: 0.65rem;
		height: 0.65rem;
		border-radius: 999px;
	}

	.meter-top strong {
		margin-left: auto;
		font-variant-numeric: tabular-nums;
		overflow-wrap: anywhere;
	}

	.meter {
		height: 0.45rem;
		margin-top: 0.35rem;
	}

	.meters small,
	.bar-value,
	.column small,
	.axis {
		color: var(--muted);
	}

	.meters small {
		display: block;
		margin-top: 0.25rem;
		font-size: 0.75rem;
	}

	.chart {
		--plot: 168px;
		display: grid;
		grid-template-columns: minmax(2.4rem, 3.6rem) minmax(0, 1fr);
		gap: 0.45rem;
		min-width: 0;
		margin-top: 0.85rem;
	}

	.axis {
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		height: var(--plot);
		margin-top: 1.45rem;
		overflow: hidden;
		font-size: 0.68rem;
		font-variant-numeric: tabular-nums;
		text-align: right;
	}

	.series {
		position: relative;
		min-width: 0;
	}

	.guides {
		position: absolute;
		top: 1.45rem;
		right: 0;
		left: 0;
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		height: var(--plot);
		pointer-events: none;
	}

	.guides span {
		border-top: 1px dashed var(--line);
	}

	.plot {
		display: flex;
		align-items: flex-end;
		gap: 0.55rem;
		min-width: 0;
		overflow-x: auto;
		padding-bottom: 0.35rem;
		scroll-snap-type: x proximity;
		scrollbar-width: thin;
	}

	.column {
		display: flex;
		flex: 1 0 3.6rem;
		flex-direction: column;
		justify-content: flex-end;
		max-width: 6.5rem;
		min-width: 0;
		scroll-snap-align: start;
	}

	.bar-value {
		display: flex;
		align-items: flex-end;
		justify-content: center;
		height: 1.45rem;
		margin: 0;
		font-size: 0.68rem;
		font-weight: 750;
		font-variant-numeric: tabular-nums;
		letter-spacing: -0.03em;
		text-align: center;
		white-space: nowrap;
	}

	.track {
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		height: var(--plot);
		padding: 0 0.28rem;
	}

	.spacer,
	.bar {
		flex-basis: 0;
		flex-shrink: 1;
		min-height: 0;
	}

	.bar {
		display: flex;
		flex-direction: column-reverse;
		width: 100%;
		overflow: hidden;
		border-radius: 0.55rem 0.55rem 0.2rem 0.2rem;
	}

	.bar span {
		display: block;
		min-height: 3px;
	}

	.column small {
		display: block;
		min-height: 1.35rem;
		margin-top: 0.35rem;
		font-size: 0.72rem;
		line-height: 1.2;
		text-align: center;
		overflow-wrap: anywhere;
	}

	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 0.7rem 1rem;
		margin: 0.35rem 0 0;
		padding: 0;
		list-style: none;
	}

	.legend li {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		font-size: 0.85rem;
		font-weight: 700;
	}

	.legend i {
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 999px;
	}

	.table-wrap {
		margin-top: 0.85rem;
		overflow-x: auto;
	}

	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.92rem;
	}

	th,
	td {
		padding: 0.7rem 0.75rem;
		border-bottom: 1px solid var(--line);
		text-align: right;
		white-space: nowrap;
	}

	thead th {
		color: var(--muted);
		font-size: 0.75rem;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}

	th:first-child,
	td:first-child,
	tbody th {
		min-width: 8.5rem;
		text-align: left;
		font-weight: 650;
		white-space: normal;
	}

	.sum,
	tfoot td,
	tfoot th {
		font-weight: 750;
	}

	tfoot {
		background: var(--canvas);
	}

	.downloads {
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr));
		align-items: stretch;
	}

	.now .kicker {
		color: var(--wine-dark);
	}

	.tiles {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 14.5rem), 1fr));
		gap: 0.65rem;
		margin-top: 0.95rem;
	}

	.tile {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.35rem;
		min-width: 0;
		min-height: 9.4rem;
		padding: 0.95rem 1rem 0.85rem;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: #fff;
		color: inherit;
		text-decoration: none;
	}

	.tile.income {
		background:
			linear-gradient(180deg, var(--wine-soft), #fff 46%),
			#fff;
	}

	.tile.stamp {
		background:
			linear-gradient(180deg, #e5f3f5, #fff 46%),
			#fff;
	}

	.badge {
		justify-self: start;
		padding: 0.16rem 0.5rem;
		border-radius: 999px;
		background: #fff;
		color: var(--wine-dark);
		font-size: 0.68rem;
		font-weight: 800;
		letter-spacing: 0.07em;
		text-transform: uppercase;
	}

	.tile.stamp .badge {
		color: #1a6b7a;
	}

	.tile strong {
		font-family: var(--display);
		font-size: 1.25rem;
		letter-spacing: -0.04em;
	}

	.tile small {
		color: var(--muted);
		font-size: 0.82rem;
		line-height: 1.35;
	}

	.tile em {
		margin-top: 0.35rem;
		color: var(--wine-dark);
		font-style: normal;
		font-size: 0.82rem;
		font-weight: 800;
	}

	.tile:hover {
		border-color: var(--wine);
		transform: translateY(-1px);
	}

	.cuts {
		display: grid;
		margin-top: 0.85rem;
		min-width: 0;
		container-type: inline-size;
	}

	.cut .pair-label {
		display: none;
	}

	.cuts-head,
	.cut {
		display: grid;
		grid-template-columns: 5.4rem 1fr 1fr;
		gap: 0.4rem;
		align-items: center;
	}

	.cuts-head {
		padding-bottom: 0.4rem;
		color: var(--muted);
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
	}

	.cut {
		padding: 0.55rem 0;
		border-top: 1px solid var(--line);
	}

	.cut span {
		display: flex;
		gap: 0.35rem;
	}

	.cut a {
		padding: 0.28rem 0.55rem;
	}

	.cut a:hover,
	.grains button:hover {
		background: var(--wine-soft);
	}

	.grains button.on:hover,
	.apply:hover {
		background: var(--wine-dark);
	}

	@container (max-width: 34rem) {
		.cuts-head {
			display: none;
		}

		.cut {
			grid-template-columns: 1fr;
			gap: 0.55rem;
			align-items: start;
			padding: 0.8rem 0;
		}

		.pair {
			flex-wrap: wrap;
		}

		.cut .pair-label {
			display: block;
			flex: 1 0 100%;
			color: var(--muted);
			font-size: 0.72rem;
			font-weight: 800;
			letter-spacing: 0.05em;
			text-transform: uppercase;
		}
	}

	@media (max-width: 760px) {
		.branches {
			grid-template-columns: 1fr;
		}
	}

	@media (max-width: 720px) {
		.grains button {
			flex-basis: calc(33.333% - 0.35rem);
		}

		.compose {
			grid-template-columns: 1fr;
			justify-items: center;
		}

		.ring {
			width: 9.2rem;
		}

		.meters {
			width: 100%;
		}

		.chart {
			--plot: 140px;
		}

		.table-wrap {
			overflow: visible;
		}

		table,
		tbody,
		tfoot {
			display: block;
		}

		thead {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}

		tr {
			display: grid;
			gap: 0.15rem;
			margin-top: 0.65rem;
			padding: 0.75rem 0.8rem;
			border: 1px solid var(--line);
			border-radius: 0.95rem;
			background: #fff;
		}

		tfoot tr {
			background: var(--canvas);
		}

		th,
		td {
			display: flex;
			justify-content: space-between;
			gap: 0.75rem;
			padding: 0.32rem 0;
			border: 0;
			text-align: right;
			white-space: normal;
		}

		tbody th,
		tfoot th {
			display: block;
			margin-bottom: 0.2rem;
			padding-bottom: 0.45rem;
			border-bottom: 1px solid var(--line);
			font-size: 0.98rem;
			text-align: left;
		}

		td::before {
			content: attr(data-label);
			color: var(--muted);
			font-size: 0.75rem;
			font-weight: 750;
			text-align: left;
		}
	}

	@media (max-width: 640px) {
		.total {
			min-height: 0;
			padding: 1.05rem 0.95rem 1rem;
		}

		.toolbar {
			padding: 0.95rem 0.9rem 1rem;
		}

		.apply {
			width: 100%;
		}

		.branches article,
		.stamps,
		.panel,
		.downloads article {
			padding: 0.85rem 0.8rem 0.9rem;
		}

		.stamps h2,
		.panel h2,
		.downloads h2 {
			font-size: 1.25rem;
		}

		.tile {
			min-height: 0;
		}

		.bar-value {
			font-size: 0.62rem;
		}
	}
</style>
