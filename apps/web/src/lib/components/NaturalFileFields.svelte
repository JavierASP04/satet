<script>
	import { NATURAL_DOCUMENTS, displayedNaturalDoc, naturalDocKind } from '#lib/natural-file.js';
	import SelectField from '#lib/components/SelectField.svelte';
	import TextAreaField from '#lib/components/TextAreaField.svelte';
	import TextField from '#lib/components/TextField.svelte';

	let { docType = '', values = {}, required = false, onDocType } = $props();

	const kind = $derived(naturalDocKind(docType));
	const selectedDoc = $derived(displayedNaturalDoc(docType));
	const today = new Intl.DateTimeFormat('en-CA', {
		timeZone: 'America/Caracas',
		year: 'numeric',
		month: '2-digit',
		day: '2-digit'
	}).format(new Date());
	const minBirth = `${Number(today.slice(0, 4)) - 120}-01-01`;

	/** @param {string} name */
	function value(name) {
		return values?.[name] ?? '';
	}
</script>

<div class="sheet">
	<SelectField
		label="Tipo de documento"
		name="docType"
		required={required}
		options={NATURAL_DOCUMENTS}
		value={selectedDoc}
		onchange={(event) => onDocType(/** @type {HTMLSelectElement} */ (event.currentTarget).value)}
	/>
	{#if kind === 'cedula' || kind === 'pasaporte'}
		<TextField
			label={kind === 'pasaporte' ? 'Número de pasaporte' : 'Número de cédula'}
			name="documentNumber"
			required={required}
			maxlength="20"
			placeholder={kind === 'pasaporte' ? 'AB1234567' : 'V-12345678'}
			value={value('documentNumber')}
		/>
	{:else if kind === 'rif'}
		<TextField
			label="RIF"
			name="rifNumber"
			required={required}
			placeholder="V-12345678-9"
			value={value('rifNumber')}
		/>
	{/if}
	{#if kind}
		<TextField
			label="Nombres"
			name="givenNames"
			required={required}
			maxlength="120"
			value={value('givenNames')}
		/>
		<TextField
			label="Apellidos"
			name="surnames"
			required={required}
			maxlength="120"
			value={value('surnames')}
		/>
		{#if kind === 'rif'}
			<TextAreaField
				label="Dirección fiscal"
				name="fiscalAddress"
				required={required}
				maxlength="2000"
				span={2}
				value={value('fiscalAddress')}
			/>
			<TextField
				label="Teléfono"
				name="phoneNumber"
				required={required}
				maxlength="20"
				value={value('phoneNumber')}
			/>
		{:else}
			<TextField
				label="Fecha de nacimiento"
				name="birthDate"
				type="date"
				required={required}
				min={minBirth}
				max={today}
				value={value('birthDate')}
			/>
			<TextField
				label="Teléfono"
				name="phoneNumber"
				required={required}
				maxlength="20"
				value={value('phoneNumber')}
			/>
		{/if}
	{:else}
		<p class="note">Elige cédula, pasaporte o RIF. Los datos del expediente cambian según el documento.</p>
	{/if}
</div>

<style>
	.sheet {
		display: contents;
	}

	.note {
		grid-column: 1 / -1;
		margin: 0;
		color: var(--muted);
		font-size: 0.92rem;
	}
</style>
