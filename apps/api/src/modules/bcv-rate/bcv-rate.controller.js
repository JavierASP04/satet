import { ERROR_CODES } from '@satet/shared';
import { HttpError } from '../../lib/http.js';
import { getPool } from '../../db/pool.js';
import { findCurrentBcvRate } from './bcv-rate.store.js';

/** @param {string} value */
function formatRate(value) {
	const [whole, frac = ''] = String(value).split('.');
	return `${whole}.${frac.padEnd(4, '0').slice(0, 4)}`;
}

/** @param {Record<string, any>} row */
export function toBcvRate(row) {
	const createdAt = row.created_at instanceof Date ? row.created_at : new Date(row.created_at);
	return {
		id: row.id,
		currency: row.currency,
		rateInVed: formatRate(row.rate_in_ved),
		effectiveDate: row.effective_date,
		createdAt: createdAt.toISOString()
	};
}

export async function listHistory(_req, res) {
	const { rows } = await getPool().query(
		`SELECT id, currency, rate_in_ved::text AS rate_in_ved,
		        to_char(effective_date, 'YYYY-MM-DD') AS effective_date, created_at
		 FROM bcv_rates
		 ORDER BY effective_date ASC
		 LIMIT 180`
	);
	res.json({ rates: rows.map(toBcvRate) });
}

export async function getCurrent(_req, res) {
	const row = await findCurrentBcvRate();
	if (!row) {
		throw new HttpError(404, ERROR_CODES.NOT_FOUND, 'No hay una tasa BCV vigente.');
	}
	res.json({ rate: toBcvRate(row) });
}
