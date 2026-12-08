import { ROLES } from '@satet/shared';
import { homeFor } from '#lib/navigation.js';

export const MANUALS = [
	{
		href: '/manual',
		label: 'General',
		title: 'Manual general',
		lede: 'Qué es el SATET, cómo se entra y qué manual leer según el rol.'
	},
	{
		href: '/manual/contribuyente',
		label: 'Contribuyente',
		title: 'Manual del contribuyente',
		lede: 'Declarar minería y el 1 por mil, pedir timbres y registrar el pago, cuando el expediente ya está aprobado.',
		role: ROLES.CONTRIBUYENTE
	},
	{
		href: '/manual/persona-natural',
		label: 'Persona natural',
		title: 'Manual de persona natural',
		lede: 'Pedir timbres fiscales y registrar el pago. Esta cuenta no declara minería ni el 1 por mil.',
		role: ROLES.PERSONA_NATURAL
	},
	{
		href: '/manual/recaudacion',
		label: 'Recaudación',
		title: 'Manual de recaudación',
		lede: 'Conciliar pagos, cuidar las cuentas institucionales, resolver timbres y leer el tablero.',
		role: ROLES.ANALISTA_RECAUDACION
	},
	{
		href: '/manual/fiscalizacion',
		label: 'Fiscalización',
		title: 'Manual de fiscalización',
		lede: 'Aprobar expedientes y resolver declaraciones mineras, regalías y retenciones del 1 por mil.',
		role: ROLES.FISCALIZACION
	},
	{
		href: '/manual/administrador',
		label: 'Administrador',
		title: 'Manual del administrador',
		lede: 'Cuentas de funcionarios, alícuotas, bancos, forma de pago de la regalía, auditoría y seguridad.',
		role: ROLES.ADMIN_SISTEMA
	}
];

/** @param {string | null | undefined} role */
export function manualForRole(role) {
	return MANUALS.find((manual) => manual.role === role) ?? null;
}

/** @param {string | null | undefined} role */
export function homeAfterManual(role) {
	return role ? homeFor(role) : '/login';
}
