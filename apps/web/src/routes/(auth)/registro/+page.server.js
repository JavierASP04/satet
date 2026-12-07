import { fail, redirect } from '@sveltejs/kit';
import { ROLES } from '@satet/shared';
import { naturalProfileBody, readNaturalValues } from '#lib/natural-file.js';
import { apiFetch, readApiError, serviceMessage } from '#lib/server/api.js';

/** @param {FormData} data @param {string} name */
function text(data, name) {
	return String(data.get(name) ?? '').trim();
}

export const actions = {
	default: async ({ request, fetch }) => {
		const data = await request.formData();
		const accountKind = text(data, 'accountKind') || ROLES.CONTRIBUYENTE;
		const email = text(data, 'email');
		const password = String(data.get('password') ?? '');
		const values =
			accountKind === ROLES.PERSONA_NATURAL
				? { ...readNaturalValues(data), email }
				: {
						accountKind,
						email,
						docType: text(data, 'docType'),
						rifNumber: text(data, 'rifNumber'),
						companyName: text(data, 'companyName'),
						commercialDenomination: text(data, 'commercialDenomination'),
						fiscalAddress: text(data, 'fiscalAddress'),
						phoneNumber: text(data, 'phoneNumber'),
						legalRepresentativeName: text(data, 'legalRepresentativeName'),
						legalRepresentativeDna: text(data, 'legalRepresentativeDna')
					};
		const payload =
			accountKind === ROLES.PERSONA_NATURAL
				? { ...naturalProfileBody(values), email, password, accountKind }
				: { ...values, password, accountKind };

		let response;
		try {
			response = await apiFetch(fetch, '/auth/register', {
				method: 'POST',
				body: JSON.stringify(payload)
			});
		} catch {
			return fail(503, { values, message: 'No se pudo contactar la API.' });
		}

		if (!response.ok) {
			const fallback = 'No se pudo crear la cuenta.';
			return fail(response.status, {
				values,
				message:
					response.status >= 500 ? serviceMessage(response, fallback) : await readApiError(response, fallback)
			});
		}

		redirect(303, '/login?registrado=1');
	}
};
