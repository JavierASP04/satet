const QUALITY = 'https://bdvconciliacionqa.banvenez.com:444';

/** Operaciones de calidad del BDV. Nacen apagadas y sin clave. */
export const BDV_OPERATIONS = [
	{
		operation: 'RECONCILE',
		title: 'Conciliación',
		url: `${QUALITY}/getMovement/v2`,
		movesMoney: false,
		summary: 'Verifica un pago móvil por cédula, teléfonos, referencia, fecha, monto y banco de origen.'
	},
	{
		operation: 'RECONCILE_BATCH',
		title: 'Conciliación múltiple',
		url: `${QUALITY}/api/consulta/consultaMultiple/v2`,
		movesMoney: false,
		summary: 'Consulta varias referencias y dice si cada una ya está conciliada.'
	},
	{
		operation: 'MOVEMENTS',
		title: 'Consulta de movimientos',
		url: `${QUALITY}/apis/bdv/consulta/movimientos`,
		movesMoney: false,
		summary: 'Lista créditos y débitos de una cuenta entre dos fechas.'
	},
	{
		operation: 'BALANCE',
		title: 'Consulta de saldo',
		url: `${QUALITY}/account/balances/v2`,
		movesMoney: false,
		summary: 'Devuelve el saldo de una cuenta del RIF afiliado.'
	},
	{
		operation: 'MOBILE_BATCH',
		title: 'Pago móvil por lote',
		url: `${QUALITY}/v2/pagomovil/notificaciones/lotes/v2`,
		movesMoney: false,
		summary: 'Pagos móviles de una ventana de 15 minutos.'
	},
	{
		operation: 'PAYMENT_NOTICE',
		title: 'Notificación de pago',
		url: '',
		movesMoney: false,
		summary: 'El BDV avisa a SATET cuando entra un pago. La URL la define esta instalación.'
	},
	{
		operation: 'C2P_KEY',
		title: 'C2P clave',
		url: `${QUALITY}/BankMobilePaymentC2P/MultipleAccounts/paymentkey/v2`,
		movesMoney: true,
		summary: 'Pide la clave de cobro. No forma parte del verificador.'
	},
	{
		operation: 'C2P_PROCESS',
		title: 'C2P cobro',
		url: `${QUALITY}/BankMobilePaymentC2P/MultipleAccounts/process/v2`,
		movesMoney: true,
		summary: 'Cobra al pagador. SATET no lo usa: no es una pasarela.'
	},
	{
		operation: 'C2P_ANNUL',
		title: 'C2P anulación',
		url: `${QUALITY}/BankMobilePaymentC2P/MultipleAccounts/annulment/v2`,
		movesMoney: true,
		summary: 'Anula un cobro C2P. Queda apagado.'
	}
];

/**
 * @param {string} url
 * @param {string} apiKey
 * @param {Record<string, unknown>} body
 */
export async function postBdv(url, apiKey, body) {
	const response = await fetch(url, {
		method: 'POST',
		headers: {
			'content-type': 'application/json',
			'X-API-Key': apiKey
		},
		body: JSON.stringify(body),
		signal: AbortSignal.timeout(15000)
	});
	const payload = await response.json().catch(() => null);
	return { httpStatus: response.status, payload };
}

/**
 * @param {unknown} payload
 */
export function readReconcile(payload) {
	const body = payload && typeof payload === 'object' ? /** @type {Record<string, unknown>} */ (payload) : {};
	const code = Number(body.code);
	const message = typeof body.message === 'string' ? body.message : 'El banco no devolvió un mensaje.';
	if (code === 1000) return { outcome: 'CONFIRMADO', detail: message };
	if (/conciliado anteriormente/i.test(message)) return { outcome: 'YA_CONCILIADO', detail: message };
	if (code === 1010) return { outcome: 'NO_ENCONTRADO', detail: message };
	return { outcome: 'ERROR', detail: message };
}
