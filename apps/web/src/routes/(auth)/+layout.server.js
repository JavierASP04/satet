import { redirect } from '@sveltejs/kit';
import { homeFor } from '#lib/navigation.js';

export const load = async ({ locals }) => {
	if (locals.user) redirect(303, homeFor(locals.user.role));
};
