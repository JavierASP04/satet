import { fail } from '@sveltejs/kit';
import { hasPermission, PERMISSIONS, TAX_TYPES } from '@satet/shared';
import { apiFetch, readApiError } from '#lib/server/api.js';
import { sessionHeaders } from '#lib/server/session.js';

const TAXES = new Set(Object.values(TAX_TYPES));
const DENIED = 'No tiene permiso para gestionar los bancos.';

/** @param {typeof fetch} fetch @param {import('@sveltejs/kit').Cookies} cookies @param {string} path */
async function readJson(fetch, cookies, path) {
	const response = await apiFetch(fetch, path, { headers: sessionHeaders(cookies) });
	if (!response.ok) return { body: null, error: await readApiError(response, 'No se pudo cargar.') };
	return { body: await response.json(), error: null };
}

/** @param {typeof fetch} fetch @param {import('@sveltejs/kit').Cookies} cookies */
async function loadAccounts(fetch, cookies) {
	const loaded = await readJson(fetch, cookies, '/bank-accounts');
	return { accounts: loaded.body?.accounts ?? [], error: loaded.error };
}

export const load = async ({ fetch, cookies, parent, url }) => {
	const { user } = await parent();
	const canManageBanks = hasPermission(user.role, PERMISSIONS.BANCOS_GESTIONAR);
	const canManageAccounts = hasPermission(user.role, PERMISSIONS.CUENTAS_GESTIONAR);
	const selected = String(url.searchParams.get('banco') ?? '').trim();
	const empty = {
		banks: [],
		operations: [],
		accounts: [],
		canManageBanks,
		canManageAccounts,
		selected: /^\d{4}$/.test(selected) ? selected : '',
		forbidden: true,
		error: DENIED
	};
	if (!canManageBanks && !canManageAccounts) return empty;

	try {
		const banks = await readJson(fetch, cookies, '/banks');
		const operations = canManageBanks
			? await readJson(fetch, cookies, '/banks/operations')
			: { body: { operations: [] }, error: null };
		const accounts = canManageAccounts
			? await loadAccounts(fetch, cookies)
			: { accounts: [], error: null };
		return {
			banks: banks.body?.banks ?? [],
			operations: operations.body?.operations ?? [],
			accounts: accounts.accounts,
			canManageBanks,
			canManageAccounts,
			selected: /^\d{4}$/.test(selected) ? selected : '',
			forbidden: false,
			error: banks.error || operations.error || accounts.error
		};
	} catch {
		return { ...empty, forbidden: false, error: 'No se pudo contactar la API.' };
	}
};

export const actions = {
	active: async ({ request, fetch, cookies, locals }) => {
		if (!hasPermission(locals.user?.role, PERMISSIONS.BANCOS_GESTIONAR)) {
			return fail(403, { message: DENIED });
		}
		const data = await request.formData();
		const code = String(data.get('code') ?? '');
		const isActive = data.get('isActive') === '1';
		let response;
		try {
			response = await apiFetch(fetch, `/banks/${code}`, {
				method: 'PATCH',
				headers: sessionHeaders(cookies),
				body: JSON.stringify({ isActive })
			});
		} catch {
			return fail(503, { message: 'No se pudo contactar la API.' });
		}
		if (!response.ok) {
			return fail(response.status, { message: await readApiError(response, 'No se pudo actualizar el banco.') });
		}
		return { ok: true, message: isActive ? 'Banco activo en los selectores.' : 'Banco oculto en los selectores.' };
	},
	operation: async ({ request, fetch, cookies, locals }) => {
		if (!hasPermission(locals.user?.role, PERMISSIONS.BANCOS_GESTIONAR)) {
			return fail(403, { message: DENIED });
		}
		const data = await request.formData();
		const id = String(data.get('id') ?? '');
		const secret = String(data.get('secret') ?? '');
		const clientId = String(data.get('clientId') ?? '');
		const clientSecret = String(data.get('clientSecret') ?? '');
		let response;
		try {
			response = await apiFetch(fetch, `/banks/operations/${id}`, {
				method: 'PATCH',
				headers: sessionHeaders(cookies),
				body: JSON.stringify({
					url: String(data.get('url') ?? ''),
					isEnabled: data.get('isEnabled') === '1',
					...(secret.trim() ? { secret: secret.trim() } : {}),
					...(clientId.trim() ? { clientId: clientId.trim() } : {}),
					...(clientSecret.trim() ? { clientSecret: clientSecret.trim() } : {})
				})
			});
		} catch {
			return fail(503, { message: 'No se pudo contactar la API.' });
		}
		if (!response.ok) {
			return fail(response.status, { message: await readApiError(response, 'No se pudo guardar la API.') });
		}
		return { ok: true, message: 'API actualizada. Las credenciales no se vuelven a mostrar.' };
	},
	create: async ({ request, fetch, cookies, locals }) => {
		if (!hasPermission(locals.user?.role, PERMISSIONS.CUENTAS_GESTIONAR)) {
			return fail(403, { message: DENIED, tone: 'warn' });
		}
		const data = await request.formData();
		const bankCode = String(data.get('bankCode') ?? '').trim();
		const accountNumber = String(data.get('accountNumber') ?? '').replace(/\D/g, '');
		const accountType = String(data.get('accountType') ?? '').trim();
		const values = { bankCode, accountNumber, accountType };

		if (!/^\d{4}$/.test(bankCode)) {
			return fail(400, { values, message: 'Elige un banco de la lista.' });
		}
		if (!/^\d{20}$/.test(accountNumber)) {
			return fail(400, { values, message: 'La cuenta debe tener 20 dígitos.' });
		}
		if (!accountNumber.startsWith(bankCode)) {
			return fail(400, {
				values,
				message: 'Los primeros 4 dígitos de la cuenta tienen que ser el código de este banco.'
			});
		}
		if (!TAXES.has(accountType)) {
			return fail(400, { values, message: 'Elige el tributo de la cuenta.' });
		}

		try {
			const current = await loadAccounts(fetch, cookies);
			if (current.accounts.some((account) => account.accountNumber === accountNumber)) {
				return fail(409, { values, tone: 'warn', message: 'Ese número de cuenta ya está registrado.' });
			}
		} catch {
			return fail(503, { values, message: 'No se pudo contactar la API.' });
		}

		let response;
		try {
			response = await apiFetch(fetch, '/bank-accounts', {
				method: 'POST',
				headers: sessionHeaders(cookies),
				body: JSON.stringify({ bankCode, accountNumber, accountType })
			});
		} catch {
			return fail(503, { values, message: 'No se pudo contactar la API.' });
		}
		if (!response.ok) {
			const apiMessage =
				response.status >= 500
					? 'No se pudo completar la operación. Revisa que la base de datos esté en marcha.'
					: await readApiError(response, 'No se pudo registrar la cuenta.');
			const duplicate =
				response.status === 409 &&
				(apiMessage === 'El registro entra en conflicto con uno existente.' ||
					apiMessage === 'Ese número de cuenta ya está registrado.');
			return fail(response.status, {
				values,
				tone: response.status === 409 ? 'warn' : 'danger',
				message: duplicate ? 'Ese número de cuenta ya está registrado.' : apiMessage
			});
		}
		return {
			ok: true,
			message: 'Cuenta institucional registrada. Ya puede usarse en los pagos de ese tributo.'
		};
	},
	remove: async ({ request, fetch, cookies, locals }) => {
		if (!hasPermission(locals.user?.role, PERMISSIONS.CUENTAS_GESTIONAR)) {
			return fail(403, { message: DENIED, tone: 'warn' });
		}
		const data = await request.formData();
		const id = String(data.get('id') ?? '').trim();
		if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
			return fail(400, { message: 'La cuenta no es válida.' });
		}
		let response;
		try {
			response = await apiFetch(fetch, `/bank-accounts/${id}`, {
				method: 'DELETE',
				headers: sessionHeaders(cookies)
			});
		} catch {
			return fail(503, { message: 'No se pudo contactar la API.' });
		}
		if (!response.ok) {
			const apiMessage =
				response.status >= 500
					? 'No se pudo completar la operación. Revisa que la base de datos esté en marcha.'
					: await readApiError(response, 'No se pudo eliminar la cuenta.');
			return fail(response.status, {
				tone: response.status === 404 ? 'warn' : 'danger',
				message: apiMessage
			});
		}
		return { ok: true, message: 'Cuenta institucional eliminada.' };
	}
};
