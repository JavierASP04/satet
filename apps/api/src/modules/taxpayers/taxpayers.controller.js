import { ERROR_CODES, PERMISSIONS, hasPermission } from '@satet/shared';
import { getPool } from '../../db/pool.js';
import { withTransaction } from '../../db/tx.js';
import { writeAudit } from '../../lib/audit.js';
import { HttpError } from '../../lib/http.js';
import { taxpayerSnapshot, toTaxpayer, toUser } from '../../lib/present.js';
import { requestMeta } from '../../lib/request-meta.js';

const USER_COLUMNS = 'id, email, role, is_active, created_at, updated_at';

async function loadUser(userId) {
	const { rows } = await getPool().query(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1`, [
		userId
	]);
	return rows[0] ?? null;
}

export async function getProfile(req, res) {
	const user = await loadUser(req.user.id);
	if (!user || !user.is_active) {
		throw new HttpError(401, ERROR_CODES.UNAUTHORIZED, 'No autenticado.');
	}

	const taxpayerResult = await getPool().query('SELECT * FROM taxpayers WHERE user_id = $1', [
		user.id
	]);
	res.json({
		user: toUser(user),
		taxpayer: taxpayerResult.rows[0] ? toTaxpayer(taxpayerResult.rows[0]) : null
	});
}

export async function updateProfile(req, res) {
	const meta = requestMeta(req);
	const body = req.body;

	const taxpayer = await withTransaction(async (client) => {
		const current = await client.query('SELECT * FROM taxpayers WHERE user_id = $1 FOR UPDATE', [
			req.user.id
		]);
		const row = current.rows[0];
		if (!row) {
			throw new HttpError(
				404,
				ERROR_CODES.NOT_FOUND,
				'El usuario no tiene expediente de contribuyente.'
			);
		}
		if (row.is_approved) {
			throw new HttpError(
				403,
				ERROR_CODES.FORBIDDEN,
				'El expediente ya fue aprobado y no puede modificarse.'
			);
		}

		const updated = await client.query(
			`UPDATE taxpayers SET
         doc_type = $1,
         rif_number = $2,
         company_name = $3,
         commercial_denomination = $4,
         fiscal_address = $5,
         phone_number = $6,
         legal_representative_name = $7,
         legal_representative_dna = $8,
         given_names = $9,
         surnames = $10,
         birth_date = $11,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = $12 AND is_approved = FALSE
       RETURNING *`,
			[
				body.docType,
				body.rifNumber,
				body.companyName,
				body.commercialDenomination,
				body.fiscalAddress,
				body.phoneNumber,
				body.legalRepresentativeName,
				body.legalRepresentativeDna,
				body.givenNames ?? null,
				body.surnames ?? null,
				body.birthDate ?? null,
				row.id
			]
		);
		const next = updated.rows[0];
		if (!next) {
			throw new HttpError(
				403,
				ERROR_CODES.FORBIDDEN,
				'El expediente ya fue aprobado y no puede modificarse.'
			);
		}

		await writeAudit(client, {
			userId: req.user.id,
			action: 'UPDATE',
			tableAffected: 'taxpayers',
			recordId: next.id,
			oldValues: taxpayerSnapshot(row),
			newValues: taxpayerSnapshot(next),
			...meta
		});
		return next;
	});

	res.json({ taxpayer: toTaxpayer(taxpayer) });
}

export async function listPending(_req, res) {
	const { rows } = await getPool().query(
		`SELECT t.*, u.email
     FROM taxpayers t
     JOIN users u ON u.id = t.user_id
     WHERE t.is_approved = FALSE
     ORDER BY t.created_at ASC`
	);

	res.json({
		taxpayers: rows.map((row) => ({ ...toTaxpayer(row), email: row.email }))
	});
}

export async function approve(req, res) {
	const meta = requestMeta(req);
	const approved = req.body.approved;

	const taxpayer = await withTransaction(async (client) => {
		const current = await client.query('SELECT * FROM taxpayers WHERE id = $1 FOR UPDATE', [
			req.params.id
		]);
		const row = current.rows[0];
		if (!row) {
			throw new HttpError(404, ERROR_CODES.NOT_FOUND, 'Expediente de contribuyente no encontrado.');
		}
		if (!approved) {
			if (row.is_approved) {
				throw new HttpError(
					409,
					ERROR_CODES.CONFLICT,
					'El expediente ya fue aprobado y no se elimina desde aquí.'
				);
			}
			await writeAudit(client, {
				userId: req.user.id,
				action: 'REJECT',
				tableAffected: 'taxpayers',
				recordId: row.id,
				oldValues: taxpayerSnapshot(row),
				newValues: null,
				...meta
			});
			await client.query('DELETE FROM taxpayers WHERE id = $1', [row.id]);
			await client.query(
				`UPDATE users
				 SET email = $1, password_hash = $2, is_active = FALSE, updated_at = CURRENT_TIMESTAMP
				 WHERE id = $3`,
				[`rechazado-${row.user_id}@cuentas.satet.invalid`, 'rechazado', row.user_id]
			);
			return null;
		}
		if (row.is_approved === approved) return row;

		const updated = await client.query(
			`UPDATE taxpayers
       SET is_approved = $1, approved_by = $2, updated_at = CURRENT_TIMESTAMP
       WHERE id = $3
       RETURNING *`,
			[approved, approved ? req.user.id : null, row.id]
		);
		const next = updated.rows[0];
		await writeAudit(client, {
			userId: req.user.id,
			action: approved ? 'APPROVE' : 'REJECT',
			tableAffected: 'taxpayers',
			recordId: next.id,
			oldValues: taxpayerSnapshot(row),
			newValues: taxpayerSnapshot(next),
			...meta
		});
		return next;
	});

	if (!taxpayer) {
		res.json({ deleted: true });
		return;
	}
	res.json({ taxpayer: toTaxpayer(taxpayer) });
}

/**
 * @param {number} count
 * @param {string} one
 * @param {string} many
 */
function counted(count, one, many) {
	return `${count} ${count === 1 ? one : many}`;
}

/**
 * @param {string} id
 * @param {'warn' | 'danger'} tone
 * @param {string} title
 * @param {string} message
 * @param {string} href
 */
function notice(id, tone, title, message, href) {
	return { id, tone, title, message, href };
}

/** GET /taxpayers/alerts — avisos de la cuenta y de las bandejas que el rol atiende. */
export async function listAlerts(req, res) {
	const pool = getPool();
	const role = req.user.role;
	/** @type {ReturnType<typeof notice>[]} */
	const notifications = [];

	const { rows: taxpayers } = await pool.query(
		'SELECT id, is_approved FROM taxpayers WHERE user_id = $1',
		[req.user.id]
	);
	const taxpayer = taxpayers[0];
	if (taxpayer) {
		const [mining, filings, royalties, payments] = await Promise.all([
			pool.query(
				`SELECT id, period_year, period_month, status, is_extemporaneous
				 FROM mining_declarations
				 WHERE taxpayer_id = $1 AND status <> 'VERIFICADO'
				 ORDER BY period_year, period_month`,
				[taxpayer.id]
			),
			pool.query(
				`SELECT id FROM one_per_thousand_filings
				 WHERE taxpayer_id = $1 AND status = 'PENDIENTE'`,
				[taxpayer.id]
			),
			pool.query(
				`SELECT period_year, payment_form
				 FROM mining_royalties
				 WHERE taxpayer_id = $1 AND status = 'PENDIENTE'
				 ORDER BY period_year`,
				[taxpayer.id]
			),
			pool.query(
				`SELECT id FROM payments
				 WHERE taxpayer_id = $1 AND status = 'PENDIENTE'`,
				[taxpayer.id]
			)
		]);
		if (!taxpayer.is_approved) {
			notifications.push(
				notice(
					'expediente',
					'warn',
					'Expediente',
					'Tu expediente está pendiente de aprobación. Los módulos de tributos siguen bloqueados.',
					'/perfil'
				)
			);
		}
		for (const row of mining.rows) {
			const period = `${row.period_month}/${row.period_year}`;
			const rejected = row.status === 'RECHAZADO';
			notifications.push(
				notice(
					`mineria-${row.id}`,
					rejected || row.is_extemporaneous ? 'danger' : 'warn',
					'Declaración minera',
					rejected
						? `La declaración de ${period} fue rechazada y sigue sin pagar.`
						: row.is_extemporaneous
							? `La declaración de ${period} está fuera de tiempo y sin verificar.`
							: `La declaración de ${period} está pendiente de verificación.`,
					`/mineria/${row.id}`
				)
			);
		}
		if (filings.rows.length > 0) {
			const total = filings.rows.length;
			notifications.push(
				notice(
					'retenciones',
					'warn',
					'1 x 1000',
					`Tienes ${counted(total, 'carga pendiente', 'cargas pendientes')} de verificación.`,
					'/uno-por-mil'
				)
			);
		}
		for (const row of royalties.rows) {
			notifications.push(
				notice(
					`regalia-${row.period_year}`,
					'warn',
					'Regalía',
					row.payment_form
						? `La regalía de ${row.period_year} espera el pago o su verificación.`
						: `La regalía de ${row.period_year} espera que el administrador indique la forma de pago.`,
					'/mineria/regalias'
				)
			);
		}
		if (payments.rows.length > 0) {
			const total = payments.rows.length;
			notifications.push(
				notice(
					'pagos',
					'warn',
					'Pagos',
					`Tienes ${counted(total, 'pago pendiente', 'pagos pendientes')} de conciliación.`,
					'/pagos/mios'
				)
			);
		}
	}

	/** @type {Promise<void>[]} */
	const queues = [];
	if (hasPermission(role, PERMISSIONS.CONTRIBUYENTES_APROBAR)) {
		queues.push(
			pool
				.query(`SELECT COUNT(*)::int AS total FROM taxpayers WHERE is_approved = FALSE`)
				.then(({ rows }) => {
					const total = rows[0].total;
					if (total < 1) return;
					notifications.push(
						notice(
							'bandeja-contribuyentes',
							'warn',
							'Contribuyentes',
							`Hay ${counted(total, 'solicitud de expediente', 'solicitudes de expediente')} por aprobar.`,
							'/contribuyentes/pendientes'
						)
					);
				})
		);
	}
	if (hasPermission(role, PERMISSIONS.DECLARACIONES_RESOLVER)) {
		queues.push(
			pool
				.query(
					`SELECT
						COUNT(*) FILTER (WHERE status = 'PENDIENTE')::int AS pending,
						COUNT(*) FILTER (WHERE status = 'PENDIENTE' AND is_extemporaneous)::int AS late
					 FROM mining_declarations`
				)
				.then(({ rows }) => {
					const pending = rows[0].pending;
					const late = rows[0].late;
					if (pending < 1) return;
					const lateNote = late > 0 ? ` ${counted(late, 'está fuera de tiempo', 'están fuera de tiempo')}.` : '';
					notifications.push(
						notice(
							'bandeja-mineria',
							late > 0 ? 'danger' : 'warn',
							'Impuesto minero',
							`Hay ${counted(pending, 'declaración', 'declaraciones')} por aprobar.${lateNote}`,
							'/mineria/por-aprobar'
						)
					);
				}),
			pool
				.query(`SELECT COUNT(*)::int AS total FROM mining_royalties WHERE status = 'PENDIENTE'`)
				.then(({ rows }) => {
					const total = rows[0].total;
					if (total < 1) return;
					notifications.push(
						notice(
							'bandeja-regalias',
							'warn',
							'Regalías',
							`Hay ${counted(total, 'regalía', 'regalías')} por resolver.`,
							'/mineria/por-aprobar'
						)
					);
				}),
			pool
				.query(
					`SELECT COUNT(*)::int AS total FROM one_per_thousand_filings WHERE status = 'PENDIENTE'`
				)
				.then(({ rows }) => {
					const total = rows[0].total;
					if (total < 1) return;
					notifications.push(
						notice(
							'bandeja-retenciones',
							'warn',
							'1 x 1000',
							`Hay ${counted(total, 'carga', 'cargas')} por verificar.`,
							'/uno-por-mil'
						)
					);
				})
		);
	}
	if (hasPermission(role, PERMISSIONS.TIMBRES_RESOLVER)) {
		queues.push(
			pool
				.query(`SELECT COUNT(*)::int AS total FROM electronic_stamps WHERE status = 'SOLICITADO'`)
				.then(({ rows }) => {
					const total = rows[0].total;
					if (total < 1) return;
					notifications.push(
						notice(
							'bandeja-timbres',
							'warn',
							'Timbres',
							`Hay ${counted(total, 'solicitud de timbre', 'solicitudes de timbre')} por aprobar.`,
							'/timbres/solicitudes'
						)
					);
				})
		);
	}
	if (hasPermission(role, PERMISSIONS.PAGOS_CONCILIAR)) {
		queues.push(
			pool
				.query(`SELECT COUNT(*)::int AS total FROM payments WHERE status = 'PENDIENTE'`)
				.then(({ rows }) => {
					const total = rows[0].total;
					if (total < 1) return;
					notifications.push(
						notice(
							'bandeja-pagos',
							'warn',
							'Conciliación',
							`Hay ${counted(total, 'pago', 'pagos')} por conciliar.`,
							'/pagos/conciliacion'
						)
					);
				})
		);
	}
	await Promise.all(queues);
	res.json({ notifications });
}
