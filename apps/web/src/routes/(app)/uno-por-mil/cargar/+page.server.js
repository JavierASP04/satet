import { fail } from '@sveltejs/kit';
import { apiFetch, readApiError } from '#lib/server/api.js';
import { loadOriginBanks, originBankFrom, readVoucherField, text } from '#lib/server/payment.js';
import { sessionHeaders } from '#lib/server/session.js';

export const load = async ({ fetch, cookies, parent }) => {
	const { taxpayer } = await parent();
	const banks = await loadOriginBanks(fetch, cookies);
	if (!taxpayer?.isApproved) return { accounts: [], banks };
	const response = await apiFetch(fetch, '/bank-accounts?taxType=UN_POR_MIL', {
		headers: sessionHeaders(cookies)
	});
	if (!response.ok) return { accounts: [], banks };
	const body = await response.json();
	return { accounts: body.accounts ?? [], banks };
};

/**
 * @param {Record<string, any>} body
 * @param {{ bankReferenceNumber: string, bankAccountId: string }} values
 */
function receiptFrom(body, values) {
	const declarations = body.declaration ? [body.declaration] : (body.declarations ?? []);
	return {
		filingId: body.filingId,
		totalTaxVed: Number(body.totalTaxVed),
		bankReferenceNumber: values.bankReferenceNumber,
		bankAccountId: values.bankAccountId,
		orders: declarations.map((order) => ({
			id: order.id,
			paymentOrderNumber: order.paymentOrderNumber,
			entityName: order.entityName,
			executedAmountVed: Number(order.executedAmountVed),
			taxAmountVed: Number(order.taxAmountVed),
			executionDate: order.executionDate,
			status: order.status
		}))
	};
}

/** @param {Response} response @param {string} fallback */
async function failureMessage(response, fallback) {
	if (response.status >= 500) {
		return 'No se pudo completar la operación. Revisa que la base de datos esté en marcha.';
	}
	return readApiError(response, fallback);
}

export const actions = {
	single: async ({ request, fetch, cookies }) => {
		const data = await request.formData();
		const values = {
			paymentOrderNumber: text(data, 'paymentOrderNumber'),
			entityName: text(data, 'entityName'),
			executedAmountVed: text(data, 'executedAmountVed'),
			executionDate: text(data, 'executionDate'),
			bankReferenceNumber: text(data, 'bankReferenceNumber'),
			bankAccountId: text(data, 'bankAccountId'),
			originBankCode: text(data, 'originBankCode')
		};
		const origin = originBankFrom(data);
		const voucherRead = await readVoucherField(data);
		if (!origin || voucherRead.error) {
			return fail(400, {
				mode: 'single',
				values,
				message: voucherRead.error || 'Elige el banco de origen.'
			});
		}

		let response;
		try {
			response = await apiFetch(fetch, '/one-per-thousand/single', {
				method: 'POST',
				headers: sessionHeaders(cookies),
				body: JSON.stringify({
					paymentOrderNumber: values.paymentOrderNumber,
					entityName: values.entityName,
					executedAmountVed: Number(values.executedAmountVed),
					executionDate: values.executionDate,
					bankReferenceNumber: values.bankReferenceNumber,
					bankAccountId: values.bankAccountId,
					originBank: origin.label,
					voucher: voucherRead.voucher
				})
			});
		} catch {
			return fail(503, { mode: 'single', values, message: 'No se pudo contactar la API.' });
		}

		if (!response.ok) {
			return fail(response.status, {
				mode: 'single',
				values,
				message: await failureMessage(response, 'No se pudo registrar la orden.')
			});
		}

		const body = await response.json();
		return { receipt: receiptFrom(body, values) };
	},

	batch: async ({ request, fetch, cookies }) => {
		const data = await request.formData();
		const numbers = data.getAll('paymentOrderNumber').map((value) => String(value).trim());
		const entities = data.getAll('entityName').map((value) => String(value).trim());
		const amounts = data.getAll('executedAmountVed').map((value) => String(value).trim());
		const dates = data.getAll('executionDate').map((value) => String(value).trim());
		const orders = numbers.map((paymentOrderNumber, index) => ({
			paymentOrderNumber,
			entityName: entities[index] ?? '',
			executedAmountVed: amounts[index] ?? '',
			executionDate: dates[index] ?? ''
		}));
		const filled = orders.filter(
			(order) => order.paymentOrderNumber || order.entityName || order.executedAmountVed
		);
		const values = {
			bankReferenceNumber: text(data, 'bankReferenceNumber'),
			bankAccountId: text(data, 'bankAccountId'),
			originBankCode: text(data, 'originBankCode')
		};
		const origin = originBankFrom(data);
		const voucherRead = await readVoucherField(data);

		if (filled.length === 0 || !origin || voucherRead.error) {
			return fail(400, {
				mode: 'batch',
				orders,
				values,
				message: voucherRead.error || (!origin ? 'Elige el banco de origen.' : 'Agrega al menos una orden.')
			});
		}

		let response;
		try {
			response = await apiFetch(fetch, '/one-per-thousand/batch', {
				method: 'POST',
				headers: sessionHeaders(cookies),
				body: JSON.stringify({
					orders: filled.map((order) => ({
						paymentOrderNumber: order.paymentOrderNumber,
						entityName: order.entityName,
						executedAmountVed: Number(order.executedAmountVed),
						executionDate: order.executionDate
					})),
					bankReferenceNumber: values.bankReferenceNumber,
					bankAccountId: values.bankAccountId,
					originBank: origin.label,
					voucher: voucherRead.voucher
				})
			});
		} catch {
			return fail(503, {
				mode: 'batch',
				orders: filled,
				values,
				message: 'No se pudo contactar la API.'
			});
		}

		if (!response.ok) {
			return fail(response.status, {
				mode: 'batch',
				orders: filled,
				values,
				message: await failureMessage(response, 'No se pudo registrar la carga.')
			});
		}

		const body = await response.json();
		return { receipt: receiptFrom(body, values) };
	}
};
