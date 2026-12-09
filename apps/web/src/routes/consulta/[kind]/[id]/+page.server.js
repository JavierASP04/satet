import { API_URL } from '$app/env/private';
import { API_PREFIX } from '@satet/shared';
import { error } from '@sveltejs/kit';

const PATHS = {
	mineria: (id) => `/mining/public/${id}`,
	regalias: (id) => `/royalties/public/${id}`,
	'uno-por-mil': (id) => `/one-per-thousand/public/${id}`
};

export const load = async ({ fetch, params }) => {
	const path = PATHS[params.kind];
	if (!path) error(404, 'No se encontró el documento.');
	const response = await fetch(`${API_URL}${API_PREFIX}${path(params.id)}`);
	if (!response.ok) error(response.status === 404 ? 404 : 503, 'No se encontró el documento.');
	return { record: await response.json() };
};
