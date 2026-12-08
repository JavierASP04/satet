import { redirect } from '@sveltejs/kit';
import { apiFetch } from '#lib/server/api.js';
import { sessionHeaders } from '#lib/server/session.js';

export const load = async ({ locals, fetch, cookies }) => {
	if (!locals.user) redirect(303, '/login');
	let notifications = [];
	try {
		const response = await apiFetch(fetch, '/taxpayers/alerts', {
			headers: sessionHeaders(cookies)
		});
		if (response.ok) notifications = (await response.json()).notifications ?? [];
	} catch {
		notifications = [];
	}
	return { user: locals.user, taxpayer: locals.taxpayer, notifications };
};
