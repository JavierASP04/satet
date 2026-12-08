import { fail } from '@sveltejs/kit';
import { MINING_ACTIVITIES } from '@satet/shared';
import { apiFetch, readApiError } from '#lib/server/api.js';
import { sessionHeaders } from '#lib/server/session.js';

const ACTIVITIES = Object.values(MINING_ACTIVITIES);

export const load = async ({ fetch, cookies }) => {
	try {
		const response = await apiFetch(fetch, '/mining/tax-rates', {
			headers: sessionHeaders(cookies)
		});
		if (!response.ok) {
			return { rates: null, error: await readApiError(response, 'No se pudieron leer las alícuotas.') };
		}
		return { rates: (await response.json()).rates, error: null };
	} catch {
		return { rates: null, error: 'No se pudo contactar la API.' };
	}
};

export const actions = {
	default: async ({ request, fetch, cookies }) => {
		const data = await request.formData();
		const rates = Object.fromEntries(ACTIVITIES.map((activity) => [activity, data.get(activity)]));
		try {
			const response = await apiFetch(fetch, '/mining/tax-rates', {
				method: 'PUT',
				headers: sessionHeaders(cookies),
				body: JSON.stringify({ rates })
			});
			if (!response.ok) {
				return fail(response.status, {
					message: await readApiError(response, 'No se guardaron las alícuotas.')
				});
			}
			return { saved: true, rates: (await response.json()).rates };
		} catch {
			return fail(503, { message: 'No se pudo contactar la API.' });
		}
	}
};
