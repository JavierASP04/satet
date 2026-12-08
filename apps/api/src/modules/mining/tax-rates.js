import { MINING_ACTIVITIES, MINING_TAX_RATES } from '@satet/shared';

const ACTIVITIES = Object.values(MINING_ACTIVITIES);

/** @param {import('pg').Pool | import('pg').PoolClient} db */
export async function loadMiningRates(db) {
	try {
		const { rows } = await db.query(
			`SELECT activity_type, rate_percent::text AS rate_percent
			 FROM mining_tax_rates`
		);
		/** @type {Record<string, number>} */
		const rates = { ...MINING_TAX_RATES };
		for (const row of rows) rates[row.activity_type] = Number(row.rate_percent);
		return rates;
	} catch (err) {
		if (err && typeof err === 'object' && 'code' in err && err.code === '42P01') {
			return { ...MINING_TAX_RATES };
		}
		throw err;
	}
}

/**
 * @param {import('pg').PoolClient} client
 * @param {Record<string, number>} rates
 * @param {string | null} userId
 */
export async function saveMiningRates(client, rates, userId) {
	for (const activity of ACTIVITIES) {
		const rate = rates[activity];
		await client.query(
			`INSERT INTO mining_tax_rates (activity_type, rate_percent, updated_at, updated_by)
			 VALUES ($1, $2, CURRENT_TIMESTAMP, $3)
			 ON CONFLICT (activity_type)
			 DO UPDATE SET rate_percent = EXCLUDED.rate_percent,
			               updated_at = CURRENT_TIMESTAMP,
			               updated_by = EXCLUDED.updated_by`,
			[activity, rate, userId]
		);
	}
	return loadMiningRates(client);
}
