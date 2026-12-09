import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import pg from 'pg';
import { ensureSchema } from '../src/db/ensure-schema.js';

describe('esquema de producción', () => {
	const adminUrl = 'postgres://satet:satet@localhost:5433/postgres';
	const databaseUrl = 'postgres://satet:satet@localhost:5433/satet_schema_test';
	/** @type {import('pg').Pool} */
	let pool;

	before(async () => {
		const admin = new pg.Client({ connectionString: adminUrl });
		await admin.connect();
		await admin.query(
			`SELECT pg_terminate_backend(pid) FROM pg_stat_activity
       WHERE datname = 'satet_schema_test' AND pid <> pg_backend_pid()`
		);
		await admin.query('DROP DATABASE IF EXISTS satet_schema_test');
		await admin.query('CREATE DATABASE satet_schema_test');
		await admin.end();
		pool = new pg.Pool({ connectionString: databaseUrl });
	});

	after(async () => {
		await pool?.end();
	});

	it('aplica el esquema en una base vacía y crea el administrador sin pisar uno que ya existe', async () => {
		const missing = await pool.query(`SELECT to_regclass('public.users') AS users`);
		assert.equal(missing.rows[0].users, null);

		assert.deepEqual(await ensureSchema(pool), { schema: 'applied', admin: 'created' });

		const created = await pool.query(
			`SELECT email, role FROM users WHERE email = 'admin@satet.local'`
		);
		assert.deepEqual(created.rows, [{ email: 'admin@satet.local', role: 'ADMIN_SISTEMA' }]);
		const accounts = await pool.query('SELECT count(*)::int AS n FROM bank_accounts');
		assert.equal(accounts.rows[0].n, 5);

		await pool.query(
			`INSERT INTO users (email, password_hash, role)
       VALUES ('queda@satet.local', 'hash', 'CONTRIBUYENTE')`
		);
		await pool.query(
			`UPDATE users SET password_hash = 'cambiada' WHERE email = 'admin@satet.local'`
		);

		assert.deepEqual(await ensureSchema(pool), { schema: 'present', admin: 'kept' });

		const kept = await pool.query(`SELECT email, password_hash FROM users ORDER BY email`);
		assert.deepEqual(
			kept.rows.map((row) => row.email),
			['admin@satet.local', 'queda@satet.local']
		);
		assert.equal(kept.rows[0].password_hash, 'cambiada');

		await pool.query(`DELETE FROM users WHERE email = 'admin@satet.local'`);
		assert.deepEqual(await ensureSchema(pool), { schema: 'present', admin: 'created' });
		const restored = await pool.query(
			`SELECT email, role, password_hash <> 'cambiada' AS restored
       FROM users WHERE email = 'admin@satet.local'`
		);
		assert.deepEqual(restored.rows, [
			{ email: 'admin@satet.local', role: 'ADMIN_SISTEMA', restored: true }
		]);
		const other = await pool.query(`SELECT email FROM users WHERE email = 'queda@satet.local'`);
		assert.equal(other.rows.length, 1);
		const accountsAfter = await pool.query('SELECT count(*)::int AS n FROM bank_accounts');
		assert.equal(accountsAfter.rows[0].n, 5);
	});
});