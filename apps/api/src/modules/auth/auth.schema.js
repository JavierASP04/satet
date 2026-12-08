import { z } from 'zod';
import { DOC_TYPES, RIF_REGEX, ROLES } from '@satet/shared';

const emailSchema = z.string().trim().toLowerCase().max(255).email('Correo inválido.');

export const passwordSchema = z
	.string()
	.min(8, 'La contraseña debe tener al menos 8 caracteres.')
	.max(72, 'La contraseña no puede superar 72 caracteres.')
	.regex(/\p{L}/u, 'La contraseña debe incluir una letra.')
	.regex(/\d/, 'La contraseña debe incluir un número.');

const rifSchema = z
	.string()
	.trim()
	.toUpperCase()
	.regex(RIF_REGEX, 'RIF inválido. Use el formato J-12345678-9, G-12345678-9 o V-12345678-9.');

/** @param {number} max */
function requiredText(max) {
	return z.string().trim().min(1, 'Campo obligatorio.').max(max);
}

const commercialDenominationSchema = z
	.union([z.string().trim().max(255), z.null()])
	.optional()
	.transform((value) => (value ? value : null));

export const taxpayerProfileSchema = z.object({
	docType: z.literal(DOC_TYPES.RIF_JURIDICO, { error: 'El contribuyente usa RIF jurídico.' }),
	rifNumber: rifSchema,
	companyName: requiredText(255),
	commercialDenomination: commercialDenominationSchema,
	fiscalAddress: requiredText(2000),
	phoneNumber: requiredText(20),
	legalRepresentativeName: requiredText(255),
	legalRepresentativeDna: requiredText(20)
});

const personName = z.string().trim().min(1, 'Campo obligatorio.').max(120);

const documentNumberSchema = z
	.string()
	.trim()
	.toUpperCase()
	.transform((value) => value.replaceAll(/\s+/g, ''))
	.pipe(
		z
			.string()
			.min(5, 'Indica el número del documento.')
			.max(20, 'El número no puede superar 20 caracteres.')
			.regex(/^[A-Z0-9-]+$/, 'Usa solo letras, números y guiones.')
	);

function todayInCaracas() {
	return new Intl.DateTimeFormat('en-CA', {
		timeZone: 'America/Caracas',
		year: 'numeric',
		month: '2-digit',
		day: '2-digit'
	}).format(new Date());
}

const birthDateSchema = z
	.string()
	.trim()
	.regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha de nacimiento inválida.')
	.refine((value) => {
		const [year, month, day] = value.split('-').map(Number);
		const date = new Date(Date.UTC(year, month - 1, day));
		if (
			date.getUTCFullYear() !== year ||
			date.getUTCMonth() !== month - 1 ||
			date.getUTCDate() !== day
		) {
			return false;
		}
		const today = todayInCaracas();
		if (value > today) return false;
		return year >= Number(today.slice(0, 4)) - 120;
	}, 'Fecha de nacimiento inválida.');

const naturalDocSchema = z.enum([DOC_TYPES.CEDULA, DOC_TYPES.PASAPORTE, DOC_TYPES.RIF_NATURAL], {
	error: 'Tipo de documento inválido.'
});

/** @param {string} value */
function blank(value) {
	return String(value ?? '').trim();
}

/**
 * @param {{ docType: string, documentNumber?: string, rifNumber?: string, givenNames?: string, surnames?: string, birthDate?: string, fiscalAddress?: string, phoneNumber?: string }} value
 * @param {z.RefinementCtx} ctx
 */
function refineNatural(value, ctx) {
	/** @param {z.ZodType} schema @param {string} key @param {unknown} input */
	function check(schema, key, input) {
		const result = schema.safeParse(input);
		if (result.success) return;
		const message = result.error.issues[0]?.message ?? 'Campo obligatorio.';
		ctx.addIssue({ code: 'custom', message, path: [key] });
	}

	check(personName, 'givenNames', value.givenNames);
	check(personName, 'surnames', value.surnames);
	check(requiredText(20), 'phoneNumber', value.phoneNumber);

	if (value.docType === DOC_TYPES.RIF_NATURAL) {
		check(rifSchema, 'rifNumber', value.rifNumber);
		check(requiredText(2000), 'fiscalAddress', value.fiscalAddress);
		return;
	}

	check(documentNumberSchema, 'documentNumber', value.documentNumber);
	check(birthDateSchema, 'birthDate', value.birthDate);
}

/**
 * @param {{ docType: string, documentNumber?: string, rifNumber?: string, givenNames?: string, surnames?: string, birthDate?: string, fiscalAddress?: string, phoneNumber?: string }} input
 */
function storedNatural(input) {
	const identity = input.docType === DOC_TYPES.CEDULA || input.docType === DOC_TYPES.PASAPORTE;
	const documentNumber = identity
		? blank(input.documentNumber).toUpperCase().replaceAll(/\s+/g, '')
		: blank(input.rifNumber).toUpperCase();
	const givenNames = blank(input.givenNames);
	const surnames = blank(input.surnames);
	const fullName = `${givenNames} ${surnames}`.trim();
	return {
		docType: input.docType,
		rifNumber: documentNumber,
		companyName: fullName,
		commercialDenomination: null,
		fiscalAddress: identity ? 'No aplica' : blank(input.fiscalAddress),
		phoneNumber: blank(input.phoneNumber),
		legalRepresentativeName: fullName,
		legalRepresentativeDna: documentNumber,
		givenNames,
		surnames,
		birthDate: identity ? blank(input.birthDate) : null
	};
}

const naturalFields = z.object({
	docType: naturalDocSchema,
	documentNumber: z.string().optional(),
	rifNumber: z.string().optional(),
	givenNames: z.string().optional(),
	surnames: z.string().optional(),
	birthDate: z.string().optional(),
	fiscalAddress: z.string().optional(),
	phoneNumber: z.string().optional()
});

export const naturalTaxpayerSchema = naturalFields.superRefine(refineNatural).transform(storedNatural);

const contributorRegister = taxpayerProfileSchema.extend({
	email: emailSchema,
	password: passwordSchema,
	accountKind: z.literal(ROLES.CONTRIBUYENTE)
});

const naturalRegister = naturalFields.extend({
	email: emailSchema,
	password: passwordSchema,
	accountKind: z.literal(ROLES.PERSONA_NATURAL)
});

export const registerSchema = z
	.preprocess((input) => {
		if (!input || typeof input !== 'object' || Array.isArray(input)) return input;
		if (!('accountKind' in input) || !input.accountKind) {
			return { ...input, accountKind: ROLES.CONTRIBUYENTE };
		}
		return input;
	}, z.discriminatedUnion('accountKind', [contributorRegister, naturalRegister]))
	.superRefine((value, ctx) => {
		if (value.accountKind !== ROLES.PERSONA_NATURAL) return;
		refineNatural(value, ctx);
	})
	.transform((value) => {
		if (value.accountKind !== ROLES.PERSONA_NATURAL) return value;
		return {
			...storedNatural(value),
			email: value.email,
			password: value.password,
			accountKind: value.accountKind
		};
	});

export const loginSchema = z.object({
	email: emailSchema,
	password: z.string().min(1, 'La contraseña es obligatoria.').max(72)
});
