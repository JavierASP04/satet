<script>
	import { enhance } from '$app/forms';
	import { TAX_TYPES } from '@satet/shared';
	import Alert from '#lib/components/Alert.svelte';
	import Button from '#lib/components/Button.svelte';
	import Form from '#lib/components/Form.svelte';
	import Screen from '#lib/components/Screen.svelte';
	import SelectField from '#lib/components/SelectField.svelte';
	import TextField from '#lib/components/TextField.svelte';
	import { TAX_LABELS } from '#lib/payments.js';

	let { data, form } = $props();

	const taxes = [
		{ value: TAX_TYPES.MINERO, label: 'Impuesto minero' },
		{ value: TAX_TYPES.UN_POR_MIL, label: 'Impuesto 1 x 1000' },
		{ value: TAX_TYPES.TIMBRE_FISCAL, label: 'Timbre fiscal' }
	];

	let query = $state('');
	let accountNumber = $state('');
	let accountType = $state(TAX_TYPES.MINERO);
	let submitting = $state(false);
	let removing = $state('');
	/** @type {{ id: string, bankName: string, accountNumber: string } | null} */
	let pending = $state(null);

	/** @param {string | null | undefined} value */
	function codeOf(value) {
		return String(value ?? '').trim();
	}

	/** @param {{ bankCode?: string | null, accountNumber?: string | null }} account */
	function accountBank(account) {
		const stored = codeOf(account.bankCode);
		if (/^\d{4}$/.test(stored)) return stored;
		return String(account.accountNumber ?? '').replace(/\D/g, '').slice(0, 4);
	}

	const banks = $derived(
		(data.banks ?? []).map((bank) => ({ ...bank, code: codeOf(bank.code) }))
	);
	const selected = $derived(banks.find((bank) => bank.code === data.selected) ?? null);
	const visible = $derived.by(() => {
		const term = query.trim().toLowerCase();
		if (!term) return banks;
		return banks.filter((bank) =>
			`${bank.code} ${bank.shortName} ${bank.kind}`.toLowerCase().includes(term)
		);
	});
	const operations = $derived(
		(data.operations ?? []).filter((item) => codeOf(item.bankCode) === selected?.code)
	);
	const consults = $derived(operations.filter((item) => !item.movesMoney));
	const charges = $derived(operations.filter((item) => item.movesMoney));
	const accounts = $derived(
		(data.accounts ?? []).filter((account) => accountBank(account) === selected?.code)
	);
	const known = $derived(new Set(banks.map((bank) => bank.code)));
	const unmatched = $derived(
		(data.accounts ?? []).filter((account) => !known.has(accountBank(account)))
	);
	const counts = $derived.by(() => {
		/** @type {Record<string, number>} */
		const tally = {};
		for (const account of data.accounts ?? []) {
			const code = accountBank(account);
			if (code) tally[code] = (tally[code] ?? 0) + 1;
		}
		return tally;
	});

	$effect(() => {
		const code = data.selected;
		if (!code) return;
		document.querySelector(`a[href="?banco=${code}"]`)?.scrollIntoView({ block: 'nearest' });
	});

	$effect(() => {
		if (!form?.ok) {
			if (form?.values) {
				accountNumber = form.values.accountNumber ?? '';
				accountType = form.values.accountType || TAX_TYPES.MINERO;
			}
			return;
		}
		accountNumber = '';
		accountType = TAX_TYPES.MINERO;
	});

	/** @param {string | null | undefined} value */
	function spaced(value) {
		return String(value ?? '').replace(/(\d{4})(?=\d)/g, '$1 ');
	}

	/** @param {Event & { currentTarget: HTMLInputElement }} event */
	function onNumber(event) {
		accountNumber = event.currentTarget.value.replace(/\D/g, '').slice(0, 20);
	}
</script>

<Screen
	module="07"
	title="Bancos"
	description="Instituciones, cuentas de la Gobernación y ambiente de calidad del verificador. SATET consulta pagos; no los cobra."
	ready
>
	<div class="stack">
		{#if form?.message}
			<Alert tone={form.ok ? 'ok' : form.tone === 'warn' ? 'warn' : 'danger'}>{form.message}</Alert>
		{/if}
		{#if data.error}
			<Alert tone={data.forbidden ? 'warn' : 'danger'}>{data.error}</Alert>
		{/if}

		{#if !data.forbidden}
			<div class="workspace">
				<aside class="catalog">
					<label>
						Buscar
						<input bind:value={query} placeholder="Código o nombre" autocomplete="off" />
					</label>
					<ul>
						{#each visible as bank (bank.code)}
							<li>
								<a
									href="?banco={bank.code}"
									class:current={selected?.code === bank.code}
									aria-current={selected?.code === bank.code ? 'true' : undefined}
								>
									<span class="code">{bank.code}</span>
									<span>
										<strong>{bank.shortName}</strong>
										<small>{bank.kind}</small>
									</span>
									<span class="marks">
										{#if !bank.isActive}<em>Inactivo</em>{/if}
										{#if counts[bank.code]}<em class="count">{counts[bank.code]}</em>{/if}
									</span>
								</a>
							</li>
						{:else}
							<li class="empty">Ningún banco coincide con la búsqueda.</li>
						{/each}
					</ul>
				</aside>

				<section class="detail">
					{#if !selected}
						<div class="idle">
							<p class="kicker">Banco</p>
							<h2>Elige una institución</h2>
							<p>
								Al seleccionarla se abren sus cuentas institucionales y, si el banco lo entregó, el ambiente de calidad.
							</p>
						</div>
					{:else}
						<header class="identity">
							<div>
								<p class="kicker">{selected.code} · {selected.kind}</p>
								<h2>{selected.shortName}</h2>
							</div>
							{#if data.canManageBanks}
								<form method="POST" action="?/active" use:enhance>
									<input type="hidden" name="code" value={selected.code} />
									<input type="hidden" name="isActive" value={selected.isActive ? '0' : '1'} />
									<button type="submit" class:on={selected.isActive}>
										{selected.isActive ? 'Activo' : 'Inactivo'}
									</button>
								</form>
							{:else if !selected.isActive}
								<span class="off">Inactivo</span>
							{/if}
						</header>

						{#if data.canManageAccounts}
							<section class="panel">
								<div class="panel-head">
									<div>
										<p class="kicker">Destino de los pagos</p>
										<h3>Cuentas institucionales</h3>
									</div>
									<p>{accounts.length === 1 ? '1 cuenta' : `${accounts.length} cuentas`}</p>
								</div>
								{#if accounts.length === 0}
									<p class="muted">Este banco todavía no tiene una cuenta de la Gobernación.</p>
								{:else}
									<ul class="cards">
										{#each accounts as account (account.id)}
											<li>
												<p class="tax">{TAX_LABELS[account.accountType] ?? account.accountType}</p>
												<p class="number">{spaced(account.accountNumber)}</p>
												<p class="holder">{account.holderName || 'Gobernación del Estado Trujillo'}</p>
												<Button type="button" variant="ghost" onclick={() => (pending = account)}>
													Eliminar
												</Button>
											</li>
										{/each}
									</ul>
								{/if}
								{#if selected.isActive}
									<Form
										method="POST"
										action="?/create"
										submit={() => {
											submitting = true;
											return async ({ update }) => {
												await update();
												submitting = false;
											};
										}}
									>
										<input type="hidden" name="bankCode" value={selected.code} />
										<TextField
											label="Número de cuenta"
											name="accountNumber"
											required
											inputmode="numeric"
											autocomplete="off"
											minlength="20"
											maxlength="20"
											pattern={'\\d{20}'}
											title="20 dígitos"
											value={accountNumber}
											oninput={onNumber}
										/>
										<SelectField
											label="Tributo"
											name="accountType"
											required
											options={taxes}
											value={accountType}
											onchange={(event) => (accountType = event.currentTarget.value)}
										/>
										<Button disabled={submitting}>
											{submitting ? 'Registrando…' : 'Registrar cuenta'}
										</Button>
									</Form>
								{:else}
									<p class="muted">Activa el banco para registrar una cuenta nueva.</p>
								{/if}
							</section>
						{/if}

						{#if data.canManageBanks}
							<section class="panel">
								<div class="panel-head">
									<div>
										<p class="kicker">Verificador</p>
										<h3>Ambiente de calidad</h3>
									</div>
								</div>
								{#if operations.length === 0}
									<p class="muted">
										Este banco no tiene ambiente de calidad. Cuando entregue su documentación, las consultas se cargan aquí.
									</p>
								{:else}
									<p class="muted">
										Las consultas salen apagadas y sin clave. Encender una no aprueba el pago: la conciliación sigue siendo de tesorería.
									</p>
									<div class="ops">
										{#each consults as item (item.id)}
											<form method="POST" action="?/operation" use:enhance>
												<input type="hidden" name="id" value={item.id} />
												<header>
													<strong>{item.title}</strong>
													{#if item.isEnabled && item.hasSecret}
														<span class="ready">Lista</span>
													{:else if item.hasSecret}
														<span class="wait">Con clave</span>
													{:else}
														<span class="wait">Sin clave</span>
													{/if}
												</header>
												<p>{item.summary}</p>
												<label>
													URL
													<input name="url" value={item.url} maxlength="400" />
												</label>
												<label class="check">
													<input type="checkbox" name="isEnabled" value="1" checked={item.isEnabled} />
													Encendida
												</label>
												{#if item.bankCode === '0138'}
													<label>
														Client ID
														<input
															name="clientId"
															autocomplete="off"
															placeholder={item.hasClientId
																? 'Ya hay un client id. Escribe otro solo para reemplazarlo.'
																: 'Sin client id'}
														/>
													</label>
													<label>
														Client secret
														<input
															name="clientSecret"
															type="password"
															autocomplete="off"
															placeholder={item.hasClientSecret
																? 'Ya hay un secret. Escribe otro solo para reemplazarlo.'
																: 'Sin client secret'}
														/>
													</label>
												{:else}
													<label>
														Clave X-API-Key
														<input
															name="secret"
															type="password"
															autocomplete="off"
															placeholder={item.hasSecret
																? 'Ya hay una clave. Escribe otra solo para reemplazarla.'
																: 'Sin clave'}
														/>
													</label>
												{/if}
												<Button>Guardar</Button>
											</form>
										{/each}
									</div>
									{#if charges.length}
										<details>
											<summary>Cobros que SATET no ejecuta ({charges.length})</summary>
											<ul class="locked">
												{#each charges as item (item.id)}
													<li>
														<strong>{item.title}</strong>
														<span>{item.summary}</span>
													</li>
												{/each}
											</ul>
										</details>
									{/if}
								{/if}
							</section>
						{/if}
					{/if}
				</section>
			</div>

			{#if unmatched.length}
				<section class="panel stray">
					<div class="panel-head">
						<div>
							<p class="kicker">Fuera del catálogo</p>
							<h3>Cuentas sin código bancario</h3>
						</div>
						<p>{unmatched.length === 1 ? '1 cuenta' : `${unmatched.length} cuentas`}</p>
					</div>
					<p class="muted">
						El número no empieza por un código de la lista. Siguen activas para los pagos y se pueden eliminar aquí.
					</p>
					<ul class="cards">
						{#each unmatched as account (account.id)}
							<li>
								<p class="tax">{account.bankName}</p>
								<p class="number">{spaced(account.accountNumber)}</p>
								<p class="holder">{TAX_LABELS[account.accountType] ?? account.accountType}</p>
								<Button type="button" variant="ghost" onclick={() => (pending = account)}>Eliminar</Button>
							</li>
						{/each}
					</ul>
				</section>
			{/if}
		{/if}
	</div>
</Screen>

{#if pending}
	<div class="backdrop">
		<button type="button" class="scrim" aria-label="Cancelar" onclick={() => !removing && (pending = null)}></button>
		<div class="confirm" role="dialog" aria-modal="true" aria-labelledby="remove-title">
			<p class="kicker">Confirmar</p>
			<h2 id="remove-title">Eliminar esta cuenta</h2>
			<p>
				Se eliminará la cuenta de {pending.bankName}, {spaced(pending.accountNumber)}. Los pagos ya registrados conservan el banco.
			</p>
			<form
				method="POST"
				action="?/remove"
				use:enhance={() => {
					removing = pending?.id ?? '';
					return async ({ update }) => {
						await update();
						removing = '';
						pending = null;
					};
				}}
			>
				<input type="hidden" name="id" value={pending.id} />
				<div class="confirm-actions">
					<Button type="button" variant="ghost" onclick={() => (pending = null)} disabled={Boolean(removing)}>
						Cancelar
					</Button>
					<Button disabled={Boolean(removing)}>{removing ? 'Eliminando…' : 'Eliminar'}</Button>
				</div>
			</form>
		</div>
	</div>
{/if}

<svelte:window
	onkeydown={(event) => {
		if (pending && !removing && event.key === 'Escape') pending = null;
	}}
/>

<style>
	.stack,
	.workspace,
	.catalog,
	.detail,
	.panel,
	.ops,
	form {
		display: grid;
		gap: 0.75rem;
	}

	.workspace {
		grid-template-columns: minmax(16rem, 22rem) minmax(0, 1fr);
		align-items: start;
	}

	.catalog,
	.detail,
	.panel,
	.ops form,
	.idle {
		border: 1px solid var(--line);
		border-radius: 1.25rem;
		background: var(--surface);
	}

	.catalog {
		position: sticky;
		top: 0.75rem;
		padding: 0.8rem;
	}

	.catalog label,
	.ops form label {
		display: grid;
		gap: 0.3rem;
		font-size: 0.78rem;
		font-weight: 700;
	}

	.catalog input,
	.ops form input[name='url'],
	.ops form input[name='clientId'],
	.ops form input[type='password'] {
		width: 100%;
		padding: 0.65rem 0.75rem;
		border: 1px solid var(--line);
		border-radius: 0.8rem;
		background: var(--canvas);
		font: inherit;
		font-weight: 500;
	}

	.catalog ul,
	.cards,
	.locked {
		list-style: none;
		margin: 0;
		padding: 0;
	}

	.catalog ul {
		display: grid;
		gap: 0.3rem;
		max-height: min(70vh, 42rem);
		overflow: auto;
	}

	.catalog a,
	.empty {
		display: grid;
		grid-template-columns: auto 1fr auto;
		gap: 0.55rem;
		align-items: center;
		padding: 0.55rem 0.6rem;
		border-radius: 0.85rem;
		color: inherit;
		text-decoration: none;
	}

	.catalog a:hover,
	.catalog a.current {
		background: var(--canvas);
	}

	.catalog a.current {
		box-shadow: inset 3px 0 0 var(--wine);
	}

	.code {
		font-weight: 750;
	}

	strong,
	small,
	.kicker,
	.muted,
	.holder,
	.tax,
	.locked span {
		display: block;
	}

	small,
	.muted,
	.holder,
	.locked span,
	.identity p,
	.panel-head p,
	.idle p {
		margin: 0;
		color: var(--muted);
	}

	small,
	.tax,
	.locked span {
		font-size: 0.78rem;
	}

	.marks {
		display: grid;
		justify-items: end;
		gap: 0.2rem;
	}

	.marks em,
	.identity button,
	.off,
	.ready,
	.wait {
		border-radius: 999px;
		padding: 0.15rem 0.45rem;
		font-size: 0.7rem;
		font-style: normal;
		font-weight: 700;
		background: var(--canvas);
		color: var(--muted);
	}

	.count {
		background: var(--wine-soft);
		color: var(--wine-dark);
	}

	.detail {
		padding: 0.35rem;
		background: transparent;
		border: 0;
	}

	.stray {
		padding: 1rem 1.05rem 1.1rem;
	}

	.idle,
	.identity,
	.panel {
		padding: 1rem 1.05rem 1.1rem;
	}

	.identity {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		align-items: center;
		background:
			radial-gradient(280px 120px at 0% 0%, rgb(255 255 255 / 0.08), transparent 62%),
			var(--wine-deep);
		color: #fff;
	}

	.identity .kicker,
	.identity h2 {
		color: #fff;
	}

	.kicker {
		font-size: 0.72rem;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	h2,
	h3 {
		margin: 0.2rem 0 0;
		font-family: var(--display);
		letter-spacing: -0.03em;
	}

	h2 {
		font-size: 1.7rem;
	}

	h3 {
		font-size: 1.25rem;
	}

	.identity button {
		border: 0;
		cursor: pointer;
		font: inherit;
	}

	.identity button.on {
		background: var(--ok-soft);
		color: var(--ok);
	}

	.panel-head {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		align-items: end;
	}

	.cards {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
		gap: 0.65rem;
	}

	.cards li,
	.ops form {
		padding: 0.85rem 0.9rem;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--canvas);
	}

	.cards li {
		display: grid;
		gap: 0.2rem;
		border-left: 4px solid var(--wine);
	}

	.number {
		margin: 0;
		font-family: var(--display);
		font-size: 1.15rem;
		letter-spacing: 0.03em;
	}

	.ops {
		grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
	}

	.ops form header {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
		align-items: center;
	}

	.ready {
		background: var(--ok-soft);
		color: var(--ok);
	}

	.check {
		grid-auto-flow: column;
		justify-content: start;
		align-items: center;
	}

	details {
		padding: 0.7rem 0.85rem;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--canvas);
	}

	summary {
		cursor: pointer;
		font-weight: 700;
	}

	.locked {
		display: grid;
		gap: 0.55rem;
		margin-top: 0.7rem;
	}

	.backdrop {
		position: fixed;
		inset: 0;
		z-index: 40;
		display: grid;
		place-items: center;
		padding: 1rem;
	}

	.scrim {
		position: absolute;
		inset: 0;
		border: 0;
		background: rgb(15 46 34 / 0.55);
		cursor: pointer;
	}

	.confirm {
		position: relative;
		z-index: 1;
		width: min(100%, 28rem);
		padding: 1.25rem 1.3rem 1.3rem;
		border-radius: 1.35rem;
		background: var(--surface);
		box-shadow: 0 24px 60px rgb(15 46 34 / 0.28);
	}

	.confirm p {
		margin: 0.7rem 0 0;
		color: var(--muted);
	}

	.confirm-actions {
		display: flex;
		justify-content: flex-end;
		gap: 0.55rem;
		margin-top: 1.15rem;
	}

	@media (max-width: 900px) {
		.workspace {
			grid-template-columns: 1fr;
		}

		.catalog {
			position: static;
		}

		.catalog ul {
			max-height: 18rem;
		}
	}
</style>
