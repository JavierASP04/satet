import { homeAfterManual, manualForRole } from '#lib/manuals.js';

export const load = ({ locals }) => {
	const role = locals.user?.role ?? null;
	return {
		role,
		ownManual: manualForRole(role)?.href ?? null,
		backHref: role ? homeAfterManual(role) : '/login',
		backLabel: role ? 'Volver al sistema' : 'Iniciar sesión'
	};
};
