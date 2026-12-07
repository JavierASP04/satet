import { apiFetch, readApiError } from '#lib/server/api.js';
import { sessionHeaders } from '#lib/server/session.js';

export const load = async ({ fetch, cookies, url }) => {
	const params = new URLSearchParams();
	for (const key of ['from', 'to', 'tipo', 'ip']) {
		const value = url.searchParams.get(key);
		if (value) params.set(key, value);
	}
	const query = params.toString();
	const headers = sessionHeaders(cookies);
	try {
		const [overview, events] = await Promise.all([
			apiFetch(fetch, `/security-audit/overview${query ? `?from=${params.get('from') ?? ''}&to=${params.get('to') ?? ''}` : ''}`, { headers }),
			apiFetch(fetch, `/security-audit/events${query ? `?${query}` : ''}`, { headers })
		]);
		if (!overview.ok || !events.ok) {
			const failed = !overview.ok ? overview : events;
			return {
				overview: null,
				eventos: [],
				query,
				from: '',
				to: '',
				tipo: '',
				ip: '',
				error: await readApiError(failed, 'No se pudo leer la auditoría de seguridad.')
			};
		}
		return {
			overview: await overview.json(),
			eventos: (await events.json()).eventos ?? [],
			query,
			from: url.searchParams.get('from') ?? '',
			to: url.searchParams.get('to') ?? '',
			tipo: url.searchParams.get('tipo') ?? '',
			ip: url.searchParams.get('ip') ?? '',
			error: null
		};
	} catch {
		return {
			overview: null,
			eventos: [],
			query,
			from: '',
			to: '',
			tipo: '',
			ip: '',
			error: 'No se pudo contactar la API.'
		};
	}
};
