<script>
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
	let mode = $state('euro');
	let euros = $state('1');
	let dollars = $state('1');
	let dollarRate = $state('');
	let display = $state('0');
	let stored = $state(null);
	let operator = $state(null);
	let fresh = $state(true);

	const euroRate = $derived(series.at(-1)?.value ?? null);
	const bolivaresFromEuro = $derived(Number(euros) * (euroRate ?? 0));
	const bolivaresFromDollar = $derived(Number(dollars) * Number(dollarRate));

	/** @param {string | number} digit */
	function pressDigit(digit) {
		display = fresh || display === '0' ? String(digit) : `${display}${digit}`;
		fresh = false;
	}

	function pressDot() {
		if (fresh) {
			display = '0.';
			fresh = false;
			return;
		}
		if (!display.includes('.')) display += '.';
	}

	function apply(next) {
		const current = Number(display);
		if (stored != null && operator && !fresh) {
			const result =
				operator === '+'
					? stored + current
					: operator === '-'
						? stored - current
						: operator === '×'
							? stored * current
							: current === 0
								? stored
								: stored / current;
			display = String(Math.round(result * 10000) / 10000);
			stored = Number(display);
		} else {
			stored = current;
		}
		operator = next;
		fresh = true;
	}

	function equals() {
		if (stored == null || !operator) return;
		apply(null);
		operator = null;
		stored = null;
	}

	function clearCalc() {
		display = '0';
		stored = null;
		operator = null;
		fresh = true;
	}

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

{#if open}
	<div class="backdrop" role="presentation" onclick={() => (open = false)}></div>
	<div class="modal" role="dialog" aria-modal="true" aria-labelledby="calc-title">
		<header>
			<h2 id="calc-title">Calculadora</h2>
			<button type="button" onclick={() => (open = false)}>Cerrar</button>
		</header>
		<div class="modes">
			<button type="button" class:on={mode === 'euro'} onclick={() => (mode = 'euro')}>Euro a Bs</button>
			<button type="button" class:on={mode === 'dollar'} onclick={() => (mode = 'dollar')}>$ a Bs</button>
			<button type="button" class:on={mode === 'plain'} onclick={() => (mode = 'plain')}>Calculadora</button>
		</div>
		{#if mode === 'euro'}
			<label>
				Euros
				<input bind:value={euros} inputmode="decimal" />
			</label>
			<p class="result">
				{euroRate ? `${money(bolivaresFromEuro)} VES` : 'No hay tasa euro vigente.'}
			</p>
			{#if euroRate}<p class="hint">1 EUR = {money(euroRate)} VES</p>{/if}
		{:else if mode === 'dollar'}
			<label>
				Dólares
				<input bind:value={dollars} inputmode="decimal" />
			</label>
			<label>
				Tasa $ a VES
				<input bind:value={dollarRate} inputmode="decimal" placeholder="Bolívares por dólar" />
			</label>
			<p class="result">
				{Number(dollarRate) > 0 ? `${money(bolivaresFromDollar)} VES` : 'Indica la tasa del dólar.'}
			</p>
		{:else}
			<p class="screen">{display}</p>
			<div class="keys">
				{#each ['7', '8', '9', '4', '5', '6', '1', '2', '3', '0'] as digit (digit)}
					<button type="button" onclick={() => pressDigit(digit)}>{digit}</button>
				{/each}
				<button type="button" onclick={pressDot}>.</button>
				<button type="button" onclick={() => apply('+')}>+</button>
				<button type="button" onclick={() => apply('-')}>−</button>
				<button type="button" onclick={() => apply('×')}>×</button>
				<button type="button" onclick={() => apply('÷')}>÷</button>
				<button type="button" onclick={equals}>=</button>
				<button type="button" onclick={clearCalc}>C</button>
			</div>
		{/if}
	</div>
{/if}

<style>
	.desk {
		display: grid;
		gap: 0.85rem;
	}

	.rate,
	.modal {
		border: 1px solid var(--line);
		border-radius: 1.1rem;
		background: var(--surface);
	}

	.rate {
		padding: 0.9rem 1rem 1rem;
	}

	.kicker,
	.when,
	.hint {
		margin: 0;
		color: var(--muted);
		font-size: 0.78rem;
	}

	.now,
	.result,
	.screen {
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

	.rate > button,
	.modal header button,
	.modes button,
	.keys button {
		border: 0;
		border-radius: 999px;
		background: var(--wine);
		color: #fff;
		font: inherit;
		font-size: 0.82rem;
		font-weight: 700;
		cursor: pointer;
	}

	.rate > button,
	.modal header button,
	.modes button {
		padding: 0.35rem 0.8rem;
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

	.backdrop {
		position: fixed;
		inset: 0;
		z-index: 30;
		background: rgb(15 46 34 / 0.45);
	}

	.modal {
		position: fixed;
		z-index: 31;
		top: 0.75rem;
		left: 50%;
		width: min(26rem, calc(100% - 1.5rem));
		max-height: calc(100dvh - 1.5rem);
		padding: 1rem;
		overflow: auto;
		transform: translateX(-50%);
		box-shadow: 0 18px 50px rgb(15 46 34 / 0.2);
	}

	.modal header,
	.modes {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}

	.modal h2 {
		margin: 0;
		font-size: 1.15rem;
	}

	.modes {
		flex-wrap: wrap;
		justify-content: flex-start;
		margin: 0.8rem 0;
	}

	.modes button {
		background: var(--wine-soft);
		color: var(--wine-dark);
	}

	.modes button.on {
		background: var(--wine);
		color: #fff;
	}

	label {
		display: grid;
		gap: 0.25rem;
		margin-bottom: 0.65rem;
		font-size: 0.82rem;
		font-weight: 700;
	}

	input {
		padding: 0.45rem 0.6rem;
		border: 1px solid var(--line);
		border-radius: 0.7rem;
		font: inherit;
	}

	.keys {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 0.35rem;
	}

	.keys button {
		min-height: 2.55rem;
		padding: 0.55rem 0;
		border-radius: 0.7rem;
	}
</style>
