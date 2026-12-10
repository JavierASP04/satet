<script>
	import { untrack } from 'svelte';
	import { DOC_TYPES, ROLE_LABELS, ROLES } from '@satet/shared';
	import Alert from '#lib/components/Alert.svelte';
	import Button from '#lib/components/Button.svelte';
	import Form from '#lib/components/Form.svelte';
	import NaturalFileFields from '#lib/components/NaturalFileFields.svelte';
	import Screen from '#lib/components/Screen.svelte';
	import SelectField from '#lib/components/SelectField.svelte';
	import TextAreaField from '#lib/components/TextAreaField.svelte';
	import TextField from '#lib/components/TextField.svelte';
	import { displayedNaturalDoc, naturalDocKind } from '#lib/natural-file.js';
	import { visibleNavigation } from '#lib/navigation.js';

	let { data, form } = $props();
	let submitting = $state(false);
	let docType = $state(
		untrack(() => displayedNaturalDoc(form?.values?.docType || data.taxpayer?.docType || ''))
	);

	const documentOptions = [{ value: DOC_TYPES.RIF_JURIDICO, label: 'RIF jurídico' }];

	const documentLabels = {
		[DOC_TYPES.RIF_JURIDICO]: 'RIF jurídico',
		[DOC_TYPES.RIF_NATURAL]: 'RIF',
		[DOC_TYPES.CEDULA]: 'Cédula',
		[DOC_TYPES.PASAPORTE]: 'Pasaporte'
	};

	const roleSummaries = {
		ADMIN_SISTEMA: 'Administra el sistema, aprueba expedientes y define la forma de pago de la regalía.',
		ANALISTA_RECAUDACION: 'Concilia pagos, administra las cuentas institucionales y resuelve timbres.',
		FISCALIZACION: 'Revisa declaraciones y aprueba o rechaza expedientes y tributos.',
		CONTRIBUYENTE: 'Declara minería y 1 por mil, y solicita timbres, cuando el expediente está aprobado.',
		PERSONA_NATURAL: 'Solicita timbres fiscales cuando el expediente está aprobado.'
	};

	const accessGroups = $derived(
		visibleNavigation(data.user.role)
			.map((group) => ({
				...group,
				items: group.items.filter((item) => item.href !== '/panel')
			}))
			.filter((group) => group.items.length > 0)
	);

	const description = $derived(
		data.taxpayer
			? 'Datos de la cuenta y del expediente de contribuyente.'
			: 'Datos de la cuenta institucional y los accesos de tu rol.'
	);

	/** @param {string | null | undefined} value */
	function when(value) {
		if (!value) return '—';
		return new Intl.DateTimeFormat('es-VE', {
			dateStyle: 'medium',
			timeStyle: 'short',
			timeZone: 'America/Caracas'
		}).format(new Date(value));
	}

	const editable = $derived(Boolean(data.taxpayer) && !data.taxpayer.isApproved);

	const naturalAccount = $derived(data.user.role === ROLES.PERSONA_NATURAL);

	const displayName = $derived.by(() => {
		const taxpayer = data.taxpayer;
		if (!taxpayer) return data.user.email;
		if (data.user.role === ROLES.PERSONA_NATURAL) {
			const name = [taxpayer.givenNames, taxpayer.surnames].filter(Boolean).join(' ').trim();
			return name || taxpayer.companyName || data.user.email;
		}
		return taxpayer.companyName || data.user.email;
	});
	const initial = $derived(String(displayName || data.user.email).slice(0, 1).toUpperCase());
	const fileRows = $derived(rows.filter(([label]) => label !== 'Expediente'));
	const staffMeta = $derived([
		['Alta', when(data.user.createdAt)],
		['Actualización', when(data.user.updatedAt)],
		['Identificador', data.user.id]
	]);

	/** @param {string} label */
	function spans(label) {
		return (
			label === 'Dirección fiscal' ||
			label === 'Identificador' ||
			label === 'Razón social' ||
			label === 'Denominación comercial' ||
			label === 'Representante legal'
		);
	}

	/** @param {string | null | undefined} value */
	function birthLabel(value) {
		if (!value) return '—';
		const [year, month, day] = String(value).slice(0, 10).split('-').map(Number);
		if (!year || !month || !day) return '—';
		return new Intl.DateTimeFormat('es-VE', {
			dateStyle: 'long',
			timeZone: 'UTC'
		}).format(new Date(Date.UTC(year, month - 1, day)));
	}

	const rows = $derived.by(() => {
		const taxpayer = data.taxpayer;
		if (!taxpayer) return [];
		const kind = naturalAccount ? naturalDocKind(taxpayer.docType) : '';
		if (kind === 'cedula' || kind === 'pasaporte') {
			return [
				['Tipo de documento', documentLabels[taxpayer.docType] ?? taxpayer.docType],
				[kind === 'pasaporte' ? 'Pasaporte' : 'Cédula', taxpayer.rifNumber],
				['Nombres', taxpayer.givenNames || taxpayer.companyName],
				['Apellidos', taxpayer.surnames || '—'],
				['Fecha de nacimiento', birthLabel(taxpayer.birthDate)],
				['Teléfono', taxpayer.phoneNumber],
				['Expediente', 'Aprobado']
			];
		}
		if (kind === 'rif') {
			return [
				['Tipo de documento', 'RIF'],
				['RIF', taxpayer.rifNumber],
				['Nombres', taxpayer.givenNames || taxpayer.companyName],
				['Apellidos', taxpayer.surnames || '—'],
				['Dirección fiscal', taxpayer.fiscalAddress],
				['Teléfono', taxpayer.phoneNumber],
				['Expediente', 'Aprobado']
			];
		}
		return [
			['Tipo de documento', documentLabels[taxpayer.docType] ?? taxpayer.docType],
			['RIF', taxpayer.rifNumber],
			['Razón social', taxpayer.companyName],
			['Denominación comercial', taxpayer.commercialDenomination || '—'],
			['Dirección fiscal', taxpayer.fiscalAddress],
			['Teléfono', taxpayer.phoneNumber],
			['Representante legal', taxpayer.legalRepresentativeName],
			['Cédula del representante', taxpayer.legalRepresentativeDna],
			['Expediente', 'Aprobado']
		];
	});

	/** @param {string} name */
	function naturalValue(name) {
		if (form?.values && Object.hasOwn(form.values, name)) return form.values[name] ?? '';
		const taxpayer = data.taxpayer;
		if (!taxpayer) return '';
		if (name === 'documentNumber') {
			return naturalDocKind(taxpayer.docType) === 'rif' ? '' : (taxpayer.rifNumber ?? '');
		}
		if (name === 'givenNames') return taxpayer.givenNames || taxpayer.companyName || '';
		if (name === 'surnames') return taxpayer.surnames || '';
		if (name === 'birthDate') return taxpayer.birthDate ? String(taxpayer.birthDate).slice(0, 10) : '';
		if (name === 'fiscalAddress') {
			return taxpayer.fiscalAddress === 'No aplica' ? '' : (taxpayer.fiscalAddress ?? '');
		}
		return taxpayer[name] ?? '';
	}

	const naturalValues = $derived({
		documentNumber: naturalValue('documentNumber'),
		rifNumber: naturalValue('rifNumber'),
		givenNames: naturalValue('givenNames'),
		surnames: naturalValue('surnames'),
		birthDate: naturalValue('birthDate'),
		fiscalAddress: naturalValue('fiscalAddress'),
		phoneNumber: naturalValue('phoneNumber')
	});

	/** @param {string} name */
	function field(name) {
		if (form?.values && Object.hasOwn(form.values, name)) return form.values[name] ?? '';
		return data.taxpayer?.[name] ?? '';
	}
</script>

<Screen module="01" title="Mi perfil" {description} ready>
	<div class="stack">
		{#if form?.message}
			<Alert tone={form.ok ? 'ok' : 'danger'}>{form.message}</Alert>
		{/if}

		<section class="identity">
			<div class="who">
				<span class="avatar" aria-hidden="true">{initial}</span>
				<div>
					<p class="kicker">{ROLE_LABELS[data.user.role] ?? data.user.role}</p>
					<h2>{displayName}</h2>
					{#if displayName !== data.user.email}
						<p class="mail">{data.user.email}</p>
					{/if}
				</div>
			</div>
			<div class="badges">
				{#if data.taxpayer}
					<span class="pill" class:ok={data.taxpayer.isApproved} class:wait={!data.taxpayer.isApproved}>
						{data.taxpayer.isApproved ? 'Expediente aprobado' : 'Expediente pendiente'}
					</span>
				{:else}
					<span class="pill" class:ok={data.user.isActive} class:wait={!data.user.isActive}>
						{data.user.isActive ? 'Cuenta activa' : 'Cuenta inactiva'}
					</span>
				{/if}
			</div>
		</section>

		{#if data.taxpayer && !editable}
			<section class="sheet">
				<h3>Expediente</h3>
				<dl class="facts">
					{#each fileRows as [label, value] (label)}
						<div class:wide={spans(label)}>
							<dt>{label}</dt>
							<dd>{value}</dd>
						</div>
					{/each}
				</dl>
			</section>
			<p class="lock">El expediente ya fue aprobado y no se puede modificar.</p>
		{/if}

		{#if !data.taxpayer}
			<section class="sheet">
				<h3>Cuenta</h3>
				<dl class="facts">
					{#each staffMeta as [label, value] (label)}
						<div class:wide={spans(label)}>
							<dt>{label}</dt>
							<dd>{value}</dd>
						</div>
					{/each}
				</dl>
			</section>
			<section class="editor">
				<h3>Accesos</h3>
				<p class="hint">
					{roleSummaries[data.user.role] ??
						'Cuenta institucional, sin expediente de contribuyente.'}
				</p>
				<ul class="access">
					{#each accessGroups as group (group.label)}
						<li>
							<p>{group.label}</p>
							<div class="links">
								{#each group.items as item (item.href)}
									<a href={item.href}>{item.label}</a>
								{/each}
							</div>
						</li>
					{/each}
				</ul>
			</section>
		{:else if editable}
			<section class="editor">
				<h3>Expediente</h3>
				<p class="hint">Puedes corregir estos datos hasta que Recaudación apruebe el expediente.</p>
				<Form
					method="POST"
					columns={2}
					submit={() => {
						submitting = true;
						return async ({ update }) => {
							await update();
							submitting = false;
						};
					}}
				>
					{#if naturalAccount}
						<input type="hidden" name="accountKind" value={ROLES.PERSONA_NATURAL} />
						<NaturalFileFields
							{docType}
							values={naturalValues}
							required
							onDocType={(next) => (docType = next)}
						/>
					{:else}
					<SelectField
						label="Tipo de documento"
						name="docType"
						required
						options={documentOptions}
						value={DOC_TYPES.RIF_JURIDICO}
					/>
					<TextField
						label="RIF"
						name="rifNumber"
						required
						placeholder="J-12345678-9"
						value={field('rifNumber')}
					/>
					<TextField
						label="Razón social"
						name="companyName"
						required
						maxlength="255"
						span={2}
						value={field('companyName')}
					/>
					<TextField
						label="Denominación comercial"
						name="commercialDenomination"
						maxlength="255"
						span={2}
						value={field('commercialDenomination')}
					/>
					<TextAreaField
						label="Dirección fiscal"
						name="fiscalAddress"
						required
						maxlength="2000"
						span={2}
						value={field('fiscalAddress')}
					/>
					<TextField
						label="Teléfono"
						name="phoneNumber"
						required
						maxlength="20"
						value={field('phoneNumber')}
					/>
					<TextField
						label="Representante legal"
						name="legalRepresentativeName"
						required
						maxlength="255"
						value={field('legalRepresentativeName')}
					/>
					<TextField
						label="Cédula del representante"
						name="legalRepresentativeDna"
						required
						maxlength="20"
						span={2}
						value={field('legalRepresentativeDna')}
					/>
					{/if}
					<div class="actions">
						<Button disabled={submitting}>{submitting ? 'Guardando…' : 'Guardar expediente'}</Button>
					</div>
				</Form>
			</section>
		{/if}
	</div>
</Screen>

<style>
	.stack {
		display: grid;
		gap: 0.9rem;
		min-width: 0;
	}

	.identity,
	.sheet,
	.editor {
		border: 1px solid var(--line);
		border-radius: 1.5rem;
		background: var(--surface);
		box-shadow: 0 12px 32px rgb(15 46 34 / 0.06);
	}

	.identity {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 1rem 1.25rem;
		padding: 1.15rem 1.2rem;
		background:
			radial-gradient(420px 140px at 0% 0%, rgb(255 255 255 / 0.08), transparent 60%),
			var(--wine-deep);
		color: #fff;
	}

	.who {
		display: flex;
		align-items: center;
		gap: 0.9rem;
		min-width: 0;
	}

	.avatar {
		display: grid;
		flex: none;
		width: 3.1rem;
		height: 3.1rem;
		place-items: center;
		border-radius: 999px;
		background: #fff;
		color: var(--wine-deep);
		font-size: 1.25rem;
		font-weight: 750;
	}

	.kicker,
	.mail {
		margin: 0;
	}

	.kicker {
		color: var(--sidebar-muted);
		font-size: 0.72rem;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	.identity h2 {
		margin: 0.15rem 0 0.1rem;
		font-size: clamp(1.35rem, 4vw, 1.85rem);
		overflow-wrap: anywhere;
	}

	.mail {
		color: var(--sidebar-muted);
		font-size: 0.92rem;
		overflow-wrap: anywhere;
	}

	.badges {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}

	.pill {
		display: inline-flex;
		align-items: center;
		min-height: 2rem;
		padding: 0.25rem 0.75rem;
		border-radius: 999px;
		background: rgb(255 255 255 / 0.14);
		font-size: 0.82rem;
		font-weight: 700;
	}

	.pill.ok {
		background: #e7f6ee;
		color: var(--ok);
	}

	.pill.wait {
		background: var(--warning-soft);
		color: var(--warning);
	}

	.sheet,
	.editor {
		padding: 1.15rem 1.2rem 1.25rem;
	}

	h3 {
		margin: 0;
		font-size: 1.25rem;
	}

	.facts {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.7rem;
		margin: 0.9rem 0 0;
	}

	.facts div {
		display: grid;
		gap: 0.2rem;
		min-width: 0;
		padding: 0.75rem 0.85rem;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: #f7fbf8;
	}

	.facts .wide {
		grid-column: 1 / -1;
	}

	dt {
		color: var(--muted);
		font-size: 0.72rem;
		font-weight: 700;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	dd {
		margin: 0;
		font-size: 1.02rem;
		font-weight: 650;
		overflow-wrap: anywhere;
	}

	.hint,
	.lock {
		margin: 0.55rem 0 0;
		color: var(--muted);
		font-size: 0.95rem;
	}

	.lock {
		padding: 0.8rem 0.95rem;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--wine-soft);
		color: var(--wine-dark);
	}

	.editor :global(form) {
		margin-top: 1rem;
	}

	.actions {
		grid-column: 1 / -1;
	}

	.access {
		display: grid;
		gap: 0.95rem;
		margin: 1rem 0 0;
		padding: 0;
		list-style: none;
	}

	.access li {
		display: grid;
		gap: 0.45rem;
		padding-top: 0.85rem;
		border-top: 1px solid var(--line);
	}

	.access p {
		margin: 0;
		color: var(--muted);
		font-size: 0.72rem;
		font-weight: 700;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	.links {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}

	.links a {
		padding: 0.45rem 0.8rem;
		border-radius: 999px;
		background: var(--wine-soft);
		color: var(--wine-dark);
		font-size: 0.92rem;
		font-weight: 650;
		text-decoration: none;
	}

	.links a:hover {
		background: var(--wine);
		color: #fff;
	}

	@media (max-width: 720px) {
		.identity,
		.sheet,
		.editor {
			padding: 1rem;
			border-radius: 1.2rem;
		}

		.who {
			align-items: flex-start;
		}

		.facts {
			grid-template-columns: 1fr;
		}

		.facts .wide {
			grid-column: auto;
		}

		.actions :global(.btn) {
			width: 100%;
		}

		.links a {
			flex: 1 1 auto;
			text-align: center;
		}
	}
</style>
