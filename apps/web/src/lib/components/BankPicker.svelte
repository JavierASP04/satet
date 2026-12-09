<script>
	let { banks = [], value = '', name = 'originBankCode', onchange } = $props();

	let selected = $state(value);
	let query = $state('');
	let open = $state(false);

	const catalog = $derived(
		banks
			.filter((bank) => bank && bank.isActive !== false && bank.code)
			.map((bank) => ({
				code: String(bank.code),
				name: String(bank.shortName || bank.name || bank.code)
			}))
	);
	const chosen = $derived(catalog.find((bank) => bank.code === selected) ?? null);
	const visible = $derived.by(() => {
		const needle = query.trim().toLowerCase();
		if (!needle) return catalog;
		return catalog.filter(
			(bank) => bank.code.includes(needle) || bank.name.toLowerCase().includes(needle)
		);
	});

	/** @param {string} code */
	function pick(code) {
		selected = code;
		query = '';
		open = false;
		onchange?.(code);
	}

	function clearPick() {
		selected = '';
		query = '';
		open = true;
		onchange?.('');
	}
</script>

<div class="picker">
	<span>Banco de origen</span>
	<input type="hidden" {name} value={selected} />
	{#if chosen && !open}
		<div class="chosen">
			<strong>{chosen.code}</strong>
			<em>{chosen.name}</em>
			<button type="button" onclick={clearPick}>Cambiar</button>
		</div>
	{:else}
		<input
			type="search"
			placeholder="Código o nombre, por ejemplo 0102 o Venezuela"
			bind:value={query}
			required={!selected}
			autocomplete="off"
			onfocus={() => (open = true)}
			oninput={() => (open = true)}
		/>
		{#if open}
			<ul>
				{#each visible as bank (bank.code)}
					<li>
						<button type="button" onclick={() => pick(bank.code)}>
							<strong>{bank.code}</strong>
							{bank.name}
						</button>
					</li>
				{:else}
					<li class="empty">Ningún banco coincide.</li>
				{/each}
			</ul>
		{/if}
	{/if}
</div>

<style>
	.picker {
		display: grid;
		gap: 0.45rem;
		min-width: 0;
	}

	.picker > span {
		font-size: 0.88rem;
		font-weight: 650;
	}

	input[type='search'] {
		width: 100%;
		padding: 0.8rem 0.95rem;
		border: 1px solid var(--line);
		border-radius: 0.85rem;
		background: #fff;
		color: var(--ink);
	}

	input[type='search']:focus {
		outline: none;
		border-color: var(--wine);
		box-shadow: 0 0 0 4px var(--wine-soft);
	}

	.chosen {
		display: flex;
		align-items: center;
		gap: 0.55rem;
		min-width: 0;
		padding: 0.55rem 0.55rem 0.55rem 0.85rem;
		border: 1px solid var(--line);
		border-radius: 0.85rem;
		background: var(--wine-soft);
	}

	.chosen strong {
		font-variant-numeric: tabular-nums;
	}

	.chosen em {
		min-width: 0;
		overflow: hidden;
		color: var(--ink);
		font-style: normal;
		font-weight: 650;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.chosen button,
	ul button {
		border: 0;
		background: transparent;
		color: var(--wine-dark);
		font: inherit;
		font-weight: 750;
		cursor: pointer;
	}

	.chosen button {
		margin-left: auto;
		padding: 0.45rem 0.7rem;
		border-radius: 999px;
		background: #fff;
	}

	ul {
		display: grid;
		max-height: 14rem;
		margin: 0;
		padding: 0.25rem;
		overflow: auto;
		list-style: none;
		border: 1px solid var(--line);
		border-radius: 0.85rem;
		background: #fff;
	}

	ul button {
		display: flex;
		gap: 0.55rem;
		width: 100%;
		padding: 0.65rem 0.7rem;
		border-radius: 0.65rem;
		color: var(--ink);
		text-align: left;
	}

	ul button:hover,
	ul button:focus-visible {
		background: var(--wine-soft);
	}

	ul strong {
		font-variant-numeric: tabular-nums;
	}

	.empty {
		padding: 0.7rem;
		color: var(--muted);
	}
</style>
