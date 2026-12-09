import { json, redirect } from '@sveltejs/kit';
import { apiFetch } from '#lib/server/api.js';
import { clearIssuedStamps } from '#lib/server/issued-stamps.js';
import { clearSessionCookie, sessionHeaders } from '#lib/server/session.js';

export const POST = async ({ cookies, fetch, request, url }) => {
	const headers = sessionHeaders(cookies);
	if (headers.cookie) {
		await apiFetch(fetch, '/auth/logout', { method: 'POST', headers, body: '{}' }).catch(() => {});
	}
	clearIssuedStamps(cookies, url);
	clearSessionCookie(cookies, url);
	if (request.headers.get('x-sveltekit-action') === 'true') {
		return json({ type: 'redirect', status: 303, location: '/login' });
	}
	redirect(303, '/login');
};
