import './env-setup-register.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import pg from 'pg';
import { createApp } from '../src/app.js';
import { closePool, getPool } from '../src/db/pool.js';

describe('registro', () => {
	const adminUrl = 'postgres://satet:satet@localhost:5433/postgres';
	const databaseUrl = 'postgres://satet:satet@localhost:5433/satet_register_test';
	/** @type {import('http').Server} */
	let server;
	let base;

	before(async () => {
		const admin = new pg.Client({ connectionString: adminUrl });
		await admin.connect();
		await admin.query(
			`SELECT pg_terminate_backend(pid) FROM pg_stat_activity
       WHERE datname = 'satet_register_test' AND pid <> pg_backend_pid()`
		);
		await admin.query('DROP DATABASE IF EXISTS satet_register_test');
		await admin.query('CREATE DATABASE satet_register_test');
		await admin.end();

		const db = new pg.Client({ connectionString: databaseUrl });
		await db.connect();
		await db.query(readFileSync(new URL('../../../database/schema.sql', import.meta.url), 'utf8'));
		await db.end();

		const app = createApp();
		server = app.listen(0, '127.0.0.1');
		await new Promise((resolve, reject) => {
			server.once('listening', resolve);
			server.once('error', reject);
		});
		const address = server.address();
		if (!address || typeof address === 'string') throw new Error('Sin puerto de prueba.');
		base = `http://127.0.0.1:${address.port}`;
	});

	after(async () => {
		if (server) await new Promise((resolve) => server.close(resolve));
		await closePool();
	});

	it('guarda contribuyente y persona natural con las columnas del expediente', async () => {
		const contributor = await fetch(`${base}/api/v1/auth/register`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({
				email: 'mina@satet.test',
				password: 'clave-segura1',
				accountKind: 'CONTRIBUYENTE',
				docType: 'RIF_JURIDICO',
				rifNumber: 'J-12345678-9',
				companyName: 'Mina de prueba',
				fiscalAddress: 'Calle 1',
				phoneNumber: '04141234567',
				legalRepresentativeName: 'Ana Pérez',
				legalRepresentativeDna: 'V-12345678'
			})
		});
		assert.equal(contributor.status, 201);

		const natural = await fetch(`${base}/api/v1/auth/register`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({
				email: 'natural@satet.test',
				password: 'clave-segura1',
				accountKind: 'PERSONA_NATURAL',
				docType: 'CEDULA',
				documentNumber: 'V-12345678',
				givenNames: 'Luis',
				surnames: 'Rojas',
				birthDate: '1990-05-02',
				phoneNumber: '04141234567'
			})
		});
		const naturalBody = await natural.json();
		assert.equal(natural.status, 201, JSON.stringify(naturalBody));

		const { rows } = await getPool().query(
			`SELECT u.email, u.role, t.doc_type, t.rif_number, t.given_names, t.surnames, t.birth_date::text AS birth_date
       FROM users u
       JOIN taxpayers t ON t.user_id = u.id
       ORDER BY u.email`
		);
		assert.deepEqual(rows, [
			{
				email: 'mina@satet.test',
				role: 'CONTRIBUYENTE',
				doc_type: 'RIF_JURIDICO',
				rif_number: 'J-12345678-9',
				given_names: null,
				surnames: null,
				birth_date: null
			},
			{
				email: 'natural@satet.test',
				role: 'PERSONA_NATURAL',
				doc_type: 'CEDULA',
				rif_number: 'V-12345678',
				given_names: 'Luis',
				surnames: 'Rojas',
				birth_date: '1990-05-02'
			}
		]);
	});
});