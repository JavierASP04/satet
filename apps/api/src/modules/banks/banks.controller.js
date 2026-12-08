import { BANK_OPERATIONS, ERROR_CODES, VENEZUELAN_BANKS, bankByCode, bankLabel } from '@satet/shared';
import { z } from 'zod';
import { getPool } from '../../db/pool.js';
import { withTransaction } from '../../db/tx.js';
import { writeAudit } from '../../lib/audit.js';
import { HttpError } from '../../lib/http.js';
import { requestMeta } from '../../lib/request-meta.js';
import { BDV_OPERATIONS, postBdv, readReconcile } from './bdv.js';
import { PLAZA_OPERATIONS, consultPlaza, plazaDocument, plazaPhone } from './plaza.js';

const CODE = /^\d{4}$/;

export const codeParamsSchema = z.object({
	code: z.string().regex(CODE, 'El código del banco tiene 4 dígitos.')
});

export const operationParamsSchema = z.object({
	id: z.uuid('Identificador inválido.')
});

export const updateBankSchema = z.object({
	isActive: z.boolean()
});

export const updateOperationSchema = z.object({
	url: z.string().trim().max(400).optional(),
	isEnabled: z.boolean(),
	secret: z.string().max(500).optional(),
	clientId: z.string().max(200).optional(),
	clientSecret: z.string().max(200).optional()
});

export const verifySchema = z.object({
	paymentId: z.uuid('Identificador de pago inválido.'),
	payerId: z.string().trim().regex(/^[VEJGPVEjgpv]\d{5,12}$/, 'La cédula o RIF debe empezar por V, E, J, G o P.'),
	payerPhone: z.string().trim().regex(/^04\d{9}$/, 'El teléfono del pagador debe tener 11 dígitos y empezar por 04.'),
	destinationPhone: z.string().trim().regex(/^04\d{9}$/, 'El teléfono destino debe tener 11 dígitos y empezar por 04.')
});

let seeded = false;

/**
 * @param {{ bank_code: string, has_api_key?: boolean, has_client_id?: boolean, has_client_secret?: boolean }} row
 */
function credentialReady(row) {
	if (String(row.bank_code).trim() === '0138') return Boolean(row.has_client_id && row.has_client_secret);
	return Boolean(row.has_api_key);
}

export async function ensureBanks() {
	if (seeded) return;
	const pool = getPool();
	for (const bank of VENEZUELAN_BANKS) {
		await pool.query(
			`INSERT INTO banks (code, short_name, kind)
			 VALUES ($1, $2, $3)
			 ON CONFLICT (code) DO NOTHING`,
			[bank.code, bank.shortName, bank.kind]
		);
	}
	await seedOperations(pool, '0102', BDV_OPERATIONS);
	await seedOperations(pool, '0138', PLAZA_OPERATIONS);
	seeded = true;
}

/**
 * @param {import('pg').Pool} pool
 * @param {string} bankCode
 * @param {Array<{ operation: string, title: string, url: string, movesMoney: boolean, summary: string, method?: string }>} items
 */
async function seedOperations(pool, bankCode, items) {
	for (const item of items) {
		await pool.query(
			`INSERT INTO bank_api_operations
				(bank_code, operation, title, http_method, url, is_enabled, moves_money, summary)
			 VALUES ($1, $2, $3, $4, $5, FALSE, $6, $7)
			 ON CONFLICT (bank_code, operation) DO NOTHING`,
			[bankCode, item.operation, item.title, item.method ?? 'POST', item.url, item.movesMoney, item.summary]
		);
	}
}

/** GET /banks */
export async function list(_req, res) {
	await ensureBanks();
	const { rows } = await getPool().query(
		`SELECT code, short_name, kind, is_active
		 FROM banks
		 ORDER BY code`
	);
	res.json({
		banks: rows.map((row) => ({
			code: String(row.code).trim(),
			shortName: row.short_name,
			kind: row.kind,
			isActive: row.is_active,
			label: `${row.code} ${row.short_name}`
		}))
	});
}

/** PATCH /banks/:code */
export async function updateBank(req, res) {
	await ensureBanks();
	if (!bankByCode(req.params.code)) {
		throw new HttpError(404, ERROR_CODES.NOT_FOUND, 'Ese código no está en el catálogo.');
	}
	const bank = await withTransaction(async (client) => {
		const current = await client.query(
			'SELECT id, code, short_name, is_active FROM banks WHERE code = $1 FOR UPDATE',
			[req.params.code]
		);
		const row = current.rows[0];
		if (!row) throw new HttpError(404, ERROR_CODES.NOT_FOUND, 'No se encontró el banco.');
		const { rows } = await client.query(
			`UPDATE banks SET is_active = $2 WHERE code = $1
			 RETURNING code, short_name, kind, is_active`,
			[row.code, req.body.isActive]
		);
		await writeAudit(client, {
			userId: req.user.id,
			action: 'UPDATE',
			tableAffected: 'banks',
			recordId: row.id,
			oldValues: { isActive: row.is_active },
			newValues: { isActive: rows[0].is_active, shortName: rows[0].short_name },
			...requestMeta(req)
		});
		return rows[0];
	});
	res.json({
		bank: {
			code: bank.code,
			shortName: bank.short_name,
			kind: bank.kind,
			isActive: bank.is_active
		}
	});
}

/** GET /banks/operations */
export async function listOperations(_req, res) {
	await ensureBanks();
	const { rows } = await getPool().query(
		`SELECT o.id, o.bank_code, o.operation, o.title, o.http_method, o.url,
		        o.is_enabled, o.moves_money, o.summary,
		        EXISTS (
		          SELECT 1 FROM bank_api_secrets s
		          WHERE s.operation_id = o.id AND s.param_key = 'X-API-Key'
		        ) AS has_api_key,
		        EXISTS (
		          SELECT 1 FROM bank_api_secrets s
		          WHERE s.operation_id = o.id AND s.param_key = 'client_id'
		        ) AS has_client_id,
		        EXISTS (
		          SELECT 1 FROM bank_api_secrets s
		          WHERE s.operation_id = o.id AND s.param_key = 'client_secret'
		        ) AS has_client_secret
		 FROM bank_api_operations o
		 ORDER BY o.bank_code, o.moves_money, o.title`
	);
	res.json({
		operations: rows.map((row) => ({
			id: row.id,
			bankCode: String(row.bank_code).trim(),
			operation: row.operation,
			title: row.title,
			method: row.http_method,
			url: row.url ?? '',
			isEnabled: row.is_enabled,
			movesMoney: row.moves_money,
			summary: row.summary ?? '',
			hasClientId: row.has_client_id,
			hasClientSecret: row.has_client_secret,
			hasSecret: credentialReady(row)
		}))
	});
}

/** PATCH /banks/operations/:id */
export async function updateOperation(req, res) {
	await ensureBanks();
	const operation = await withTransaction(async (client) => {
		const current = await client.query(
			`SELECT id, bank_code, operation, title, url, is_enabled, moves_money
			 FROM bank_api_operations WHERE id = $1 FOR UPDATE`,
			[req.params.id]
		);
		const row = current.rows[0];
		if (!row) throw new HttpError(404, ERROR_CODES.NOT_FOUND, 'No se encontró la operación.');
		const url = req.body.url === undefined ? row.url : req.body.url;
		if (req.body.isEnabled && row.moves_money) {
			throw new HttpError(
				409,
				ERROR_CODES.CONFLICT,
				'Esa operación mueve dinero. SATET solo verifica pagos y no la enciende.'
			);
		}
		const { rows } = await client.query(
			`UPDATE bank_api_operations
			 SET url = $2, is_enabled = $3, updated_at = NOW(), updated_by = $4
			 WHERE id = $1
			 RETURNING id, bank_code, operation, title, http_method, url, is_enabled, moves_money, summary`,
			[row.id, url || null, req.body.isEnabled, req.user.id]
		);
		const secret = typeof req.body.secret === 'string' ? req.body.secret.trim() : '';
		const clientId = typeof req.body.clientId === 'string' ? req.body.clientId.trim() : '';
		const clientSecret = typeof req.body.clientSecret === 'string' ? req.body.clientSecret.trim() : '';
		if (secret) await saveSecret(client, row.id, 'X-API-Key', secret);
		if (clientId) await saveSecret(client, row.id, 'client_id', clientId);
		if (clientSecret) await saveSecret(client, row.id, 'client_secret', clientSecret);
		await writeAudit(client, {
			userId: req.user.id,
			action: 'UPDATE',
			tableAffected: 'bank_api_operations',
			recordId: row.id,
			oldValues: { url: row.url, isEnabled: row.is_enabled },
			newValues: {
				url: rows[0].url,
				isEnabled: rows[0].is_enabled,
				secretChanged: Boolean(secret || clientId || clientSecret)
			},
			...requestMeta(req)
		});
		const secretRow = await client.query(
			`SELECT param_key FROM bank_api_secrets WHERE operation_id = $1`,
			[row.id]
		);
		const keys = new Set(secretRow.rows.map((item) => item.param_key));
		return {
			...rows[0],
			has_api_key: keys.has('X-API-Key'),
			has_client_id: keys.has('client_id'),
			has_client_secret: keys.has('client_secret')
		};
	});
	res.json({
		operation: {
			id: operation.id,
			bankCode: operation.bank_code,
			operation: operation.operation,
			title: operation.title,
			method: operation.http_method,
			url: operation.url ?? '',
			isEnabled: operation.is_enabled,
			movesMoney: operation.moves_money,
			summary: operation.summary ?? '',
			hasClientId: operation.has_client_id,
			hasClientSecret: operation.has_client_secret,
			hasSecret: credentialReady(operation)
		}
	});
}

/**
 * @param {import('pg').PoolClient} client
 * @param {string} operationId
 * @param {string} key
 * @param {string} value
 */
async function saveSecret(client, operationId, key, value) {
	await client.query(
		`INSERT INTO bank_api_secrets (operation_id, param_key, param_value)
		 VALUES ($1, $2, $3)
		 ON CONFLICT (operation_id, param_key)
		 DO UPDATE SET param_value = EXCLUDED.param_value`,
		[operationId, key, value]
	);
}

/**
 * @param {import('pg').Pool | import('pg').PoolClient} db
 * @param {string} operationId
 * @param {string[]} keys
 */
async function readSecrets(db, operationId, keys) {
	const { rows } = await db.query(
		`SELECT param_key, param_value FROM bank_api_secrets
		 WHERE operation_id = $1 AND param_key = ANY($2::text[])`,
		[operationId, keys]
	);
	return Object.fromEntries(rows.map((row) => [row.param_key, row.param_value]));
}

async function readKey(db, operationId) {
	const { rows } = await db.query(
		`SELECT param_value FROM bank_api_secrets
		 WHERE operation_id = $1 AND param_key = 'X-API-Key'`,
		[operationId]
	);
	return rows[0]?.param_value ?? '';
}

/** POST /banks/verify — consulta al banco receptor. No aprueba el pago. */
export async function verifyPayment(req, res) {
	await ensureBanks();
	const pool = getPool();
	const { rows } = await pool.query(
		`SELECT p.id, p.bank_reference_number, p.origin_bank, p.origin_bank_code,
		        to_char(p.payment_date, 'YYYY-MM-DD') AS payment_date,
		        p.amount_paid_ved::text AS amount_paid_ved,
		        b.account_number, b.bank_name, b.bank_code, b.holder_rif
		 FROM payments p
		 JOIN bank_accounts b ON b.id = p.target_bank_account_id
		 WHERE p.id = $1`,
		[req.body.paymentId]
	);
	const payment = rows[0];
	if (!payment) throw new HttpError(404, ERROR_CODES.NOT_FOUND, 'No se encontró el pago.');

	const receiver = String(payment.bank_code || String(payment.account_number).slice(0, 4)).trim();
	const origin =
		payment.origin_bank_code ||
		(CODE.test(String(payment.origin_bank).slice(0, 4)) ? String(payment.origin_bank).slice(0, 4) : '');

	const outcome = await consultReceiver(pool, receiver, {
		cedulaPagador: req.body.payerId.toUpperCase(),
		telefonoPagador: req.body.payerPhone,
		telefonoDestino: req.body.destinationPhone,
		referencia: payment.bank_reference_number,
		fechaPago: payment.payment_date,
		importe: Number(payment.amount_paid_ved).toFixed(2),
		bancoOrigen: origin,
		reqCed: false,
		holderRif: payment.holder_rif
	});

	await pool.query(
		`INSERT INTO bank_verifications
			(payment_id, bank_code, operation, reference, outcome, detail, requested_by)
		 VALUES ($1, $2, $3, $4, $5, $6, $7)`,
		[
			payment.id,
			receiver,
			BANK_OPERATIONS.RECONCILE,
			payment.bank_reference_number,
			outcome.outcome,
			outcome.detail,
			req.user.id
		]
	);

	res.json({
		outcome: outcome.outcome,
		detail: outcome.detail,
		bank: bankLabel(receiver) || payment.bank_name,
		changesPayment: false
	});
}

/**
 * @param {import('pg').Pool} pool
 * @param {string} receiver
 * @param {Record<string, unknown>} body
 */
/**
 * @param {import('pg').Pool} pool
 * @param {Record<string, unknown>} body
 */
async function consultPlazaPayment(pool, body) {
	const holderId = plazaDocument(String(body.holderRif ?? ''));
	if (!holderId) {
		return {
			outcome: 'ERROR',
			detail: 'La cuenta institucional no tiene un RIF que Plaza pueda consultar. El pago sigue pendiente.'
		};
	}
	const { rows } = await pool.query(
		`SELECT id, url, is_enabled
		 FROM bank_api_operations
		 WHERE bank_code = '0138' AND operation = $1`,
		[BANK_OPERATIONS.RECONCILE]
	);
	const operation = rows[0];
	if (!operation?.is_enabled || !operation.url) {
		return {
			outcome: 'SIN_CREDENCIAL',
			detail: 'La comprobación de Banco Plaza está apagada. Actívala en Bancos cuando el banco entregue las credenciales.'
		};
	}
	const secrets = await readSecrets(pool, operation.id, ['client_id', 'client_secret']);
	if (!secrets.client_id || !secrets.client_secret) {
		return {
			outcome: 'SIN_CREDENCIAL',
			detail: 'Faltan el client id o el client secret de Banco Plaza. Cárgalos en Bancos; no se llama al banco sin ellos.'
		};
	}
	try {
		return await consultPlaza({
			clientId: secrets.client_id,
			clientSecret: secrets.client_secret,
			url: operation.url,
			holderId,
			query: {
				acc: '0',
				fi: String(body.fechaPago ?? ''),
				ff: String(body.fechaPago ?? ''),
				tlf: plazaPhone(String(body.telefonoPagador ?? '')),
				tlfa: plazaPhone(String(body.telefonoDestino ?? '')),
				id_Pago: plazaDocument(String(body.cedulaPagador ?? ''))
			},
			expected: {
				referencia: String(body.referencia ?? ''),
				importe: String(body.importe ?? '')
			}
		});
	} catch {
		return {
			outcome: 'ERROR',
			detail: 'No se pudo contactar a Banco Plaza. El pago no cambió de estado.'
		};
	}
}

/**
 * @param {import('pg').Pool} pool
 * @param {string} receiver
 * @param {Record<string, unknown>} body
 */
async function consultReceiver(pool, receiver, body) {
	if (receiver === '0138') return consultPlazaPayment(pool, body);
	if (receiver !== '0102') {
		const name = bankLabel(receiver) || receiver;
		return {
			outcome: 'SIN_ADAPTADOR',
			detail: `${name} todavía no tiene adaptador. La consulta queda registrada y el pago sigue pendiente.`
		};
	}
	const { rows } = await pool.query(
		`SELECT id, url, is_enabled, moves_money
		 FROM bank_api_operations
		 WHERE bank_code = '0102' AND operation = $1`,
		[BANK_OPERATIONS.RECONCILE]
	);
	const operation = rows[0];
	if (!operation?.is_enabled || !operation.url) {
		return {
			outcome: 'SIN_CREDENCIAL',
			detail: 'La conciliación del Banco de Venezuela está apagada. Actívala en Bancos cuando el banco entregue la clave.'
		};
	}
	const apiKey = await readKey(pool, operation.id);
	if (!apiKey) {
		return {
			outcome: 'SIN_CREDENCIAL',
			detail: 'Falta la clave del Banco de Venezuela. Cárgala en Bancos; no se llama al banco sin ella.'
		};
	}
	try {
		const result = await postBdv(operation.url, apiKey, body);
		return readReconcile(result.payload);
	} catch {
		return {
			outcome: 'ERROR',
			detail: 'No se pudo contactar al Banco de Venezuela. El pago no cambió de estado.'
		};
	}
}
