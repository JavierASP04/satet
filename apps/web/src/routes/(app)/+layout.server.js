import { redirect } from '@sveltejs/kit';
import { PERMISSIONS, hasPermission } from '@satet/shared';
import { apiFetch } from '#lib/server/api.js';
import { sessionHeaders } from '#lib/server/session.js';

export const load = async ({ locals, fetch, cookies }) => {
	if (!locals.user) redirect(303, '/login');
	let notifications = [];
	let rates = [];
	const headers = sessionHeaders(cookies);
	try {
		const response = await apiFetch(fetch, '/taxpayers/alerts', { headers });
		if (response.ok) notifications = (await response.json()).notifications ?? [];
	} catch {
		notifications = [];
	}
	if (hasPermission(locals.user.role, PERMISSIONS.DASHBOARD_POA)) {
		try {
			const history = await apiFetch(fetch, '/bcv-rate/history', { headers });
			if (history.ok) rates = (await history.json()).rates ?? [];
		} catch {
			rates = [];
		}
	}
	return { user: locals.user, taxpayer: locals.taxpayer, notifications, rates };
};
