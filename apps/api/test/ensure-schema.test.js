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

	it('aplica schema.sql en una base vacía y no lo vuelve a ejecutar si users ya existe', async () => {
		const missing = await pool.query(`SELECT to_regclass('public.users') AS users`);
		assert.equal(missing.rows[0].users, null);

		assert.equal(await ensureSchema(pool), 'applied');

		const created = await pool.query(`SELECT to_regclass('public.users') AS users`);
		assert.equal(created.rows[0].users, 'users');
		const accounts = await pool.query('SELECT count(*)::int AS n FROM bank_accounts');
		assert.equal(accounts.rows[0].n, 5);

		await pool.query(
			`INSERT INTO users (email, password_hash, role)
       VALUES ('queda@satet.local', 'hash', 'CONTRIBUYENTE')`
		);

		assert.equal(await ensureSchema(pool), 'present');

		const kept = await pool.query(`SELECT email FROM users`);
		assert.deepEqual(
			kept.rows.map((row) => row.email),
			['queda@satet.local']
		);
		const accountsAfter = await pool.query('SELECT count(*)::int AS n FROM bank_accounts');
		assert.equal(accountsAfter.rows[0].n, 5);
	});
});