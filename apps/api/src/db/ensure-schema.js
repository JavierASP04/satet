import { readFileSync } from 'node:fs';

const SCHEMA_LOCK = 728154;
const schemaSql = readFileSync(new URL('../../../../database/schema.sql', import.meta.url), 'utf8');

/**
 * Aplica `database/schema.sql` solo si no existe `public.users`.
 * Si la tabla ya está, no ejecuta el archivo: no borra ni reescribe datos.
 * @param {import('pg').Pool} pool
 * @returns {Promise<'applied' | 'present'>}
 */
export async function ensureSchema(pool) {
	const client = await pool.connect();
	try {
		await client.query('SELECT pg_advisory_lock($1)', [SCHEMA_LOCK]);
		const { rows } = await client.query(`SELECT to_regclass('public.users') AS users`);
		if (rows[0]?.users) return 'present';
		await client.query(schemaSql);
		return 'applied';
	} finally {
		await client.query('SELECT pg_advisory_unlock($1)', [SCHEMA_LOCK]).catch(() => {});
		client.release();
	}
}
