import { readFileSync } from 'node:fs';

const SCHEMA_LOCK = 728154;
const schemaSql = readFileSync(new URL('../../../../database/schema.sql', import.meta.url), 'utf8');
const adminSeedSql = readFileSync(new URL('../../../../database/seeds/dev.sql', import.meta.url), 'utf8');

/**
 * Aplica `database/schema.sql` solo si no existe `public.users`.
 * Después asegura el administrador de `database/seeds/dev.sql` si ese correo no existe.
 * No borra filas ni cambia la clave de un administrador que ya está.
 * @param {import('pg').Pool} pool
 * @returns {Promise<{ schema: 'applied' | 'present', admin: 'created' | 'kept' }>}
 */
export async function ensureSchema(pool) {
	const client = await pool.connect();
	try {
		await client.query('SELECT pg_advisory_lock($1)', [SCHEMA_LOCK]);
		const { rows } = await client.query(`SELECT to_regclass('public.users') AS users`);
		const schema = rows[0]?.users ? 'present' : 'applied';
		if (schema === 'applied') await client.query(schemaSql);
		const existing = await client.query(`SELECT 1 FROM users WHERE email = 'admin@satet.local'`);
		if (existing.rowCount === 0) await client.query(adminSeedSql);
		return { schema, admin: existing.rowCount === 0 ? 'created' : 'kept' };
	} finally {
		await client.query('SELECT pg_advisory_unlock($1)', [SCHEMA_LOCK]).catch(() => {});
		client.release();
	}
}
