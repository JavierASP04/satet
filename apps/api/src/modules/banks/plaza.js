const QUALITY = 'https://openapiqa.bancoplaza.com';

/** Operaciones de calidad de Banco Plaza. Nacen apagadas y sin credenciales. */
export const PLAZA_OPERATIONS = [
	{
		operation: 'RECONCILE',
		title: 'Comprobación de pago móvil',
		method: 'GET',
		url: `${QUALITY}/pagos/p2p/v1/v1/pagos/p2p/{id}`,
		movesMoney: false,
		summary:
			'Busca pagos recibidos por fecha, teléfono y cédula, y compara la referencia y el monto. No aprueba el pago.'
	},
	{
		operation: 'BALANCE',
		title: 'Consulta de saldo',
		method: 'GET',
		url: `${QUALITY}/cuentas/v1/v0/cuentas/{cuenta}`,
		movesMoney: false,
		summary: 'Devuelve la cuenta y el saldo disponible. Usa el mismo client id de la comprobación.'
	},
	{
		operation: 'C2P_PROCESS',
		title: 'C2P cobro',
		method: 'POST',
		url: `${QUALITY}/pagos/c2p/v1/v0/pagos/c2p`,
		movesMoney: true,
		summary: 'Cobra al pagador. SATET no lo usa: no es una pasarela.'
	},
	{
		operation: 'C2P_ANNUL',
		title: 'C2P anulación',
		method: 'DELETE',
		url: `${QUALITY}/pagos/c2p/v1/v0/pagos/c2p/{ref}`,
		movesMoney: true,
		summary: 'Anula un cobro C2P. Queda apagado.'
	}
];

/**
 * @param {string} apiUrl
 */
export function plazaTokenUrl(apiUrl) {
	return String(apiUrl).includes('://openapi.bancoplaza.com')
		? 'https://portalapi.bancoplaza.com/oauth2/token'
		: 'https://portalapiqa.bancoplaza.com/oauth2/token';
}

/**
 * Letra más 11 dígitos, como pide Plaza (V00013759368).
 * @param {string | null | undefined} document
 */
export function plazaDocument(document) {
	const raw = String(document ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
	const letter = raw.slice(0, 1);
	const digits = raw.slice(1).replace(/\D/g, '');
	if (!/^[VEJGP]$/.test(letter) || !digits) return '';
	return `${letter}${digits.slice(-11).padStart(11, '0')}`;
}

/**
 * 04141234567 → 00584141234567.
 * @param {string | null | undefined} phone
 */
export function plazaPhone(phone) {
	const digits = String(phone ?? '').replace(/\D/g, '').replace(/^0/, '');
	return digits ? `0058${digits}` : '';
}

/**
 * @param {string} clientId
 * @param {string} clientSecret
 * @param {string} apiUrl
 */
async function plazaAccessToken(clientId, clientSecret, apiUrl) {
	const response = await fetch(plazaTokenUrl(apiUrl), {
		method: 'POST',
		headers: {
			'content-type': 'application/x-www-form-urlencoded',
			authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`
		},
		body: 'grant_type=client_credentials',
		signal: AbortSignal.timeout(15000)
	});
	const payload = await response.json().catch(() => null);
	const token =
		payload && typeof payload === 'object' && typeof payload.access_token === 'string' ? payload.access_token : '';
	return token;
}

/**
 * Pide el token y consulta pagos recibidos. El token no sale de esta función.
 * @param {{ clientId: string, clientSecret: string, url: string, holderId: string, query: Record<string, string>, expected: { referencia: string, importe: string } }} request
 */
export async function consultPlaza(request) {
	const token = await plazaAccessToken(request.clientId, request.clientSecret, request.url);
	if (!token) {
		return {
			outcome: 'SIN_CREDENCIAL',
			detail: 'Plaza no entregó acceso. Revisa el client id y el client secret en Bancos.'
		};
	}
	const endpoint = request.url.includes('{id}')
		? request.url.replaceAll('{id}', encodeURIComponent(request.holderId))
		: `${request.url.replace(/\/$/, '')}/${encodeURIComponent(request.holderId)}`;
	const result = await getPlaza(endpoint, token, request.query);
	return readPlazaPayments(result.httpStatus, result.headers, result.payload, request.expected);
}

/**
 * @param {string} url
 * @param {string} token
 * @param {Record<string, string>} query
 */
export async function getPlaza(url, token, query) {
	const target = new URL(url);
	for (const [key, value] of Object.entries(query)) {
		if (value) target.searchParams.set(key, value);
	}
	const response = await fetch(target, {
		headers: { accept: 'application/json', authorization: `Bearer ${token}` },
		signal: AbortSignal.timeout(15000)
	});
	const payload = await response.json().catch(() => null);
	return { httpStatus: response.status, headers: response.headers, payload };
}

/**
 * @param {unknown} left
 * @param {unknown} right
 */
function sameReference(left, right) {
	const bank = String(left ?? '').replace(/\D/g, '');
	const payment = String(right ?? '').replace(/\D/g, '');
	if (!bank || !payment) return false;
	return bank === payment || bank.endsWith(payment) || payment.endsWith(bank);
}

/**
 * @param {unknown} left
 * @param {unknown} right
 */
function sameAmount(left, right) {
	const bank = Number(left);
	const payment = Number(right);
	return Number.isFinite(bank) && Number.isFinite(payment) && Math.abs(bank - payment) < 0.009;
}

/**
 * @param {number} httpStatus
 * @param {Headers} headers
 * @param {unknown} payload
 * @param {{ referencia: string, importe: string }} expected
 */
export function readPlazaPayments(httpStatus, headers, payload, expected) {
	const code = headers.get('codigorespuesta') ?? '';
	const message = headers.get('descripcioncliente') || 'Plaza no devolvió un mensaje.';
	if (httpStatus === 401 || code === 'A003' || code === 'A004') {
		return {
			outcome: 'SIN_CREDENCIAL',
			detail: 'Plaza rechazó el acceso. Revisa el client id y el client secret en Bancos.'
		};
	}
	if (httpStatus === 204 || code === 'E003') {
		return { outcome: 'NO_ENCONTRADO', detail: 'Plaza no tiene un pago con esos datos. El pago sigue pendiente.' };
	}
	if (code && code !== '0000') {
		return { outcome: 'ERROR', detail: message };
	}
	const body = payload && typeof payload === 'object' ? /** @type {Record<string, unknown>} */ (payload) : {};
	const payments = Array.isArray(body.pagos) ? body.pagos : [];
	const referenced = payments.filter(
		(item) => item && typeof item === 'object' && sameReference(item.referencia, expected.referencia)
	);
	const matched = referenced.filter((item) => sameAmount(item.monto, expected.importe));
	if (matched.length > 0) {
		const row = /** @type {Record<string, unknown>} */ (matched[0]);
		return {
			outcome: 'CONFIRMADO',
			detail: `Plaza confirmó la referencia ${row.referencia} por ${row.monto} bolívares. El pago sigue pendiente hasta que tesorería lo verifique.`
		};
	}
	if (referenced.length > 0) {
		return {
			outcome: 'NO_ENCONTRADO',
			detail: 'Plaza tiene esa referencia, pero el monto no coincide. El pago sigue pendiente.'
		};
	}
	return {
		outcome: 'NO_ENCONTRADO',
		detail: 'Plaza respondió, pero ninguna referencia coincide con el pago. El pago sigue pendiente.'
	};
}
