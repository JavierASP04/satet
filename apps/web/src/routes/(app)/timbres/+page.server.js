import { apiFetch, readApiError } from '#lib/server/api.js';
import { loadCurrentRate } from '#lib/server/bcv-rate.js';
import { sessionHeaders } from '#lib/server/session.js';

export const load = async ({ fetch, cookies }) => {
	const rate = await loadCurrentRate(fetch, cookies);
	try {
		const response = await apiFetch(fetch, '/stamps/mine', {
			headers: sessionHeaders(cookies)
		});
		if (!response.ok) {
			return {
				...rate,
				stamps: [],
				error:
					response.status >= 500
						? 'No se pudo completar la operación. Revisa que la base de datos esté en marcha.'
						: await readApiError(response, 'No se pudieron cargar los timbres.')
			};
		}
		const body = await response.json();
		return { ...rate, stamps: body.stamps ?? [], error: null };
	} catch {
		return { ...rate, stamps: [], error: 'No se pudo contactar la API.' };
	}
};
