import { ERROR_CODES, STAMP_VALIDITY_DAYS } from '@satet/shared';
import { getPool } from '../../db/pool.js';
import { HttpError } from '../../lib/http.js';
import { buildXlsx } from '../../lib/xlsx.js';
import { formatFixed } from '../../lib/present.js';
import { sendPdf } from '../../lib/planilla.js';
import { renderManagementPdf, renderStampPdf } from './reports.pdf.js';

/** Ramos de la especificación, en ese orden. */
const BRANCHES = [
	{ taxType: 'MINERO', label: 'Minería' },
	{ taxType: 'UN_POR_MIL', label: '1x1000' },
	{ taxType: 'TIMBRE_FISCAL', label: 'Timbres' }
];

const VERIFIED = `status = 'VERIFICADO' AND verified_at IS NOT NULL`;

/**
 * Lo recaudado: pagos verificados y obligaciones ya aprobadas que no tienen
 * un pago verificado asociado. Así no se cuenta dos veces la misma plata.
 */
const COLLECTED = `
	SELECT tax_type, amount_paid_ved, verified_at
	FROM (
		SELECT tax_type::text, amount_paid_ved, verified_at
		FROM payments
		WHERE status = 'VERIFICADO' AND verified_at IS NOT NULL
		UNION ALL
		SELECT 'MINERO'::text, d.total_ved, COALESCE(d.resolved_at, d.declaration_date)
		FROM mining_declarations d
		WHERE d.status = 'VERIFICADO'
		  AND NOT EXISTS (
			SELECT 1 FROM payments p
			WHERE p.status = 'VERIFICADO'
			  AND p.related_kind = 'MINING_DECLARATION'
			  AND p.related_id = d.id
		  )
		UNION ALL
		SELECT 'UN_POR_MIL'::text, f.total_tax_ved, COALESCE(f.resolved_at, f.created_at)
		FROM one_per_thousand_filings f
		WHERE f.status = 'VERIFICADO'
		  AND NOT EXISTS (
			SELECT 1 FROM payments p
			WHERE p.status = 'VERIFICADO'
			  AND p.related_kind = 'ONE_PER_THOUSAND_FILING'
			  AND p.related_id = f.id
		  )
		UNION ALL
		SELECT 'MINERO'::text, r.amount_ved, COALESCE(r.resolved_at, r.created_at)
		FROM mining_royalties r
		WHERE r.status = 'VERIFICADO'
		  AND r.payment_form IS DISTINCT FROM 'ESPECIE'
		  AND NOT EXISTS (
			SELECT 1 FROM payments p
			WHERE p.status = 'VERIFICADO'
			  AND p.related_kind = 'MINING_ROYALTY'
			  AND p.related_id = r.id
		  )
		UNION ALL
		SELECT 'TIMBRE_FISCAL'::text, s.amount_ved, COALESCE(s.resolved_at, s.created_at)
		FROM electronic_stamps s
		WHERE s.status IN ('ACTIVO', 'CONSUMIDO')
		  AND NOT EXISTS (
			SELECT 1 FROM payments p
			WHERE p.status = 'VERIFICADO'
			  AND p.related_kind = 'ELECTRONIC_STAMP'
			  AND (p.related_id = s.id OR p.related_id::text = s.uuid_code)
		  )
	) collected
`;

const GRAINS = new Set(['hour', 'day', 'week', 'fortnight', 'month', 'year']);

const GRAIN_FILE = {
	hour: 'hora',
	day: 'dia',
	week: 'semana',
	fortnight: 'quincena',
	month: 'mes',
	year: 'anio'
};

const STAMP_STATUS_LABELS = {
	SOLICITADO: 'Solicitado',
	ACTIVO: 'Activo',
	CONSUMIDO: 'Consumido',
	RECHAZADO: 'Rechazado',
	ANULADO: 'Anulado'
};

/** @param {import('express').Request['query']} query */
export function reportRange(query) {
	const grain = query.grain ? String(query.grain) : null;
	const from = query.from ? String(query.from) : null;
	const to = query.to ? String(query.to) : null;
	if (grain && !GRAINS.has(grain)) {
		throw new HttpError(
			400,
			ERROR_CODES.VALIDATION_ERROR,
			'El período debe ser hora, día, semana, quincena, mes o año.'
		);
	}
	if ((from && !/^\d{4}-\d{2}-\d{2}$/.test(from)) || (to && !/^\d{4}-\d{2}-\d{2}$/.test(to))) {
		throw new HttpError(400, ERROR_CODES.VALIDATION_ERROR, 'La fecha del reporte no es válida.');
	}
	return { grain, from, to };
}

/**
 * @param {'hour' | 'day' | 'week' | 'fortnight' | 'month' | 'year' | null} grain
 * @param {string} [column]
 */
function bucketExpr(grain, column = 'verified_at') {
	const instant = `timezone('America/Caracas', ${column})`;
	if (grain === 'hour') return `to_char(${instant}, 'YYYY-MM-DD HH24:00')`;
	if (grain === 'day') return `to_char(${instant}, 'YYYY-MM-DD')`;
	if (grain === 'week') return `to_char(${instant}, 'IYYY-"W"IW')`;
	if (grain === 'fortnight') {
		return `to_char(${instant}, 'YYYY-MM') || CASE WHEN EXTRACT(DAY FROM ${instant}) <= 15 THEN '-1Q' ELSE '-2Q' END`;
	}
	if (grain === 'year') return `to_char(${instant}, 'YYYY')`;
	return `to_char(${instant}, 'YYYY-MM')`;
}

/**
 * @param {{ grain: string | null, from: string | null, to: string | null }} range
 * @param {unknown[]} params
 */
function rangeClause(range, params) {
	const parts = [];
	if (range.from) {
		params.push(range.from);
		parts.push(`(timezone('America/Caracas', verified_at))::date >= $${params.length}::date`);
	}
	if (range.to) {
		params.push(range.to);
		parts.push(`(timezone('America/Caracas', verified_at))::date <= $${params.length}::date`);
	}
	return parts.length ? ` AND ${parts.join(' AND ')}` : '';
}

/**
 * Recaudación ya registrada: pagos verificados y obligaciones aprobadas.
 * El mes es el calendario de America/Caracas de verified_at.
 * @param {{ grain?: string | null, from?: string | null, to?: string | null }} [range]
 */
export async function loadRevenueSummary(range = { grain: null, from: null, to: null }) {
	const pool = getPool();
	const totalParams = [];
	const typeParams = [];
	const monthParams = [];
	const bucketParams = [];
	const totalWhere = rangeClause(range, totalParams);
	const typeWhere = rangeClause(range, typeParams);
	const monthWhere = rangeClause(range, monthParams);
	const bucketWhere = rangeClause(range, bucketParams);
	const [total, byType, byMonth, byBucket, stamps] = await Promise.all([
		pool.query(
			`SELECT COALESCE(SUM(amount_paid_ved), 0)::text AS total_ved
			 FROM (${COLLECTED}) collected
			 WHERE TRUE${totalWhere}`,
			totalParams
		),
		pool.query(
			`SELECT tax_type, SUM(amount_paid_ved)::text AS total_ved
			 FROM (${COLLECTED}) collected
			 WHERE TRUE${typeWhere}
			 GROUP BY tax_type`,
			typeParams
		),
		pool.query(
			`SELECT to_char(timezone('America/Caracas', verified_at), 'YYYY-MM') AS month,
			        tax_type,
			        SUM(amount_paid_ved)::text AS total_ved
			 FROM (${COLLECTED}) collected
			 WHERE TRUE${monthWhere}
			 GROUP BY 1, 2
			 ORDER BY 1, 2`,
			monthParams
		),
		pool.query(
			`SELECT ${bucketExpr(range.grain)} AS bucket,
			        tax_type,
			        SUM(amount_paid_ved)::text AS total_ved
			 FROM (${COLLECTED}) collected
			 WHERE TRUE${bucketWhere}
			 GROUP BY 1, 2
			 ORDER BY 1, 2`,
			bucketParams
		),
		loadStampReport(range)
	]);

	const branches = branchTotals(byType.rows);
	/** @type {Map<string, Map<string, string>>} */
	const months = new Map();
	for (const row of byMonth.rows) {
		const bucket = months.get(row.month) ?? new Map();
		bucket.set(row.tax_type, row.total_ved);
		months.set(row.month, bucket);
	}

	return {
		currency: 'VES',
		grain: range.grain ?? 'month',
		from: range.from,
		to: range.to,
		totalVed: money(total.rows[0].total_ved),
		byBranch: branches,
		stamps,
		buckets: bucketList(byBucket.rows),
		months: [...months.entries()].map(([month, amounts]) => {
			const monthBranches = branchTotals(
				[...amounts.entries()].map(([tax_type, total_ved]) => ({ tax_type, total_ved }))
			);
			return {
				month,
				totalVed: sumMoney(monthBranches.map((branch) => branch.totalVed)),
				byBranch: monthBranches
			};
		})
	};
}

/** GET /reports/revenue-summary */
export async function revenueSummary(req, res) {
	res.status(200).json(await loadRevenueSummary(reportRange(req.query)));
}

/** GET /reports/export/excel */
export async function exportExcel(req, res) {
	const range = reportRange(req.query);
	const params = [];
	const filters = [];
	if (range.from) {
		params.push(range.from);
		filters.push(`p.payment_date >= $${params.length}::date`);
	}
	if (range.to) {
		params.push(range.to);
		filters.push(`p.payment_date <= $${params.length}::date`);
	}
	const where = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
	const period = bucketExpr(range.grain, 'COALESCE(p.verified_at, p.payment_date::timestamptz)');
	const { rows } = await getPool().query(
		`SELECT ${period} AS period,
		        to_char(p.payment_date, 'YYYY-MM-DD') AS payment_date,
		        t.rif_number, t.company_name, p.tax_type, p.bank_reference_number,
		        p.origin_bank, b.bank_name, b.account_number,
		        p.amount_paid_ved::text AS amount_paid_ved, p.status,
		        p.rejection_reason, p.verified_at, p.related_kind, p.related_id::text AS related_id
		 FROM payments p
		 JOIN taxpayers t ON t.id = p.taxpayer_id
		 JOIN bank_accounts b ON b.id = p.target_bank_account_id
		 ${where}
		 ORDER BY p.payment_date, p.created_at`,
		params
	);
	const header = [
		'Período',
		'Fecha de pago',
		'RIF',
		'Contribuyente',
		'Ramo',
		'Referencia',
		'Banco de origen',
		'Banco destino',
		'Cuenta destino',
		'Monto VES',
		'Estado',
		'Motivo de rechazo',
		'Verificado en',
		'Obligación',
		'Identificador'
	];
	const body = rows.map((row) => [
		row.period ?? '',
		row.payment_date,
		row.rif_number,
		row.company_name,
		row.tax_type,
		row.bank_reference_number,
		row.origin_bank,
		row.bank_name,
		row.account_number,
		money(row.amount_paid_ved),
		row.status,
		row.rejection_reason ?? '',
		iso(row.verified_at) ?? '',
		row.related_kind ?? '',
		row.related_id ?? ''
	]);
	const file = buildXlsx('Conciliacion', [header, ...body]);
	res.status(200);
	res.setHeader(
		'Content-Type',
		'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
	);
	res.setHeader(
		'Content-Disposition',
		`attachment; filename="conciliacion-${GRAIN_FILE[range.grain ?? 'month']}.xlsx"`
	);
	res.setHeader('Content-Length', String(file.length));
	res.send(file);
}

/** GET /reports/export/pdf */
export async function exportPdf(req, res) {
	const summary = await loadRevenueSummary(reportRange(req.query));
	const pdf = await renderManagementPdf(summary);
	sendPdf(res, pdf, `informe-gestion-${GRAIN_FILE[summary.grain] ?? 'mes'}.pdf`);
}

/** GET /reports/export/stamps/excel */
export async function exportStampExcel(req, res) {
	const range = reportRange(req.query);
	const rows = await loadStampRows(range);
	const header = [
		'Período',
		'Emitido',
		'RIF',
		'Contribuyente',
		'Código',
		'Concepto',
		'UUID',
		'Euros',
		'VES',
		'Estado'
	];
	const body = rows.map((row) => [
		row.period ?? '',
		row.issued_at ?? '',
		row.rif_number ?? '',
		row.company_name ?? '',
		row.fee_code ?? '',
		row.concept ?? '',
		row.uuid_code ?? '',
		money(row.amount_eur),
		money(row.amount_ved),
		STAMP_STATUS_LABELS[row.status] ?? row.status ?? ''
	]);
	const file = buildXlsx('Timbres', [header, ...body]);
	const name = `timbres-${GRAIN_FILE[range.grain ?? 'month']}.xlsx`;
	res.status(200);
	res.setHeader(
		'Content-Type',
		'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
	);
	res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
	res.setHeader('Content-Length', String(file.length));
	res.send(file);
}

/** GET /reports/export/stamps/pdf */
export async function exportStampPdf(req, res) {
	const range = reportRange(req.query);
	const report = await loadStampSeries(range);
	const pdf = await renderStampPdf(report);
	sendPdf(res, pdf, `timbres-${GRAIN_FILE[report.grain] ?? 'mes'}.pdf`);
}

/**
 * @param {{ grain: string | null, from: string | null, to: string | null }} range
 */
async function loadStampReport(range) {
	const params = [];
	const parts = [`status IN ('ACTIVO', 'CONSUMIDO')`];
	if (range.from) {
		params.push(range.from);
		parts.push(`(timezone('America/Caracas', created_at))::date >= $${params.length}::date`);
	}
	if (range.to) {
		params.push(range.to);
		parts.push(`(timezone('America/Caracas', created_at))::date <= $${params.length}::date`);
	}
	const payParams = [];
	const payParts = [`tax_type = 'TIMBRE_FISCAL'`, VERIFIED];
	if (range.from) {
		payParams.push(range.from);
		payParts.push(
			`(timezone('America/Caracas', verified_at))::date >= $${payParams.length}::date`
		);
	}
	if (range.to) {
		payParams.push(range.to);
		payParts.push(`(timezone('America/Caracas', verified_at))::date <= $${payParams.length}::date`);
	}
	const [sold, collected] = await Promise.all([
		getPool().query(
			`SELECT COUNT(*)::int AS sold, COUNT(DISTINCT taxpayer_id)::int AS users
			 FROM electronic_stamps
			 WHERE ${parts.join(' AND ')}`,
			params
		),
		getPool().query(
			`SELECT COALESCE(SUM(amount_paid_ved), 0)::text AS total_ved
			 FROM (${COLLECTED}) collected
			 WHERE tax_type = 'TIMBRE_FISCAL'${payParts
					.filter((part) => part !== `tax_type = 'TIMBRE_FISCAL'` && part !== VERIFIED)
					.map((part) => ` AND ${part}`)
					.join('')}`,
			payParams
		)
	]);
	return {
		usersServed: sold.rows[0].users,
		stampsSold: sold.rows[0].sold,
		amountCollectedVed: money(collected.rows[0].total_ved),
		validityDays: STAMP_VALIDITY_DAYS
	};
}

const PERIOD_LABEL = {
	hour: 'Por hora',
	day: 'Por día',
	week: 'Por semana',
	fortnight: 'Por quincena',
	month: 'Por mes',
	year: 'Por año'
};

/**
 * @param {{ grain: string | null, from: string | null, to: string | null }} range
 */
function stampDateClause(range, params) {
	const parts = [];
	if (range.from) {
		params.push(range.from);
		parts.push(`(timezone('America/Caracas', s.created_at))::date >= $${params.length}::date`);
	}
	if (range.to) {
		params.push(range.to);
		parts.push(`(timezone('America/Caracas', s.created_at))::date <= $${params.length}::date`);
	}
	return parts.length ? parts.join(' AND ') : 'TRUE';
}

/**
 * @param {{ grain: string | null, from: string | null, to: string | null }} range
 */
async function loadStampRows(range) {
	const params = [];
	const where = stampDateClause(range, params);
	const period = bucketExpr(range.grain, 's.created_at');
	const { rows } = await getPool().query(
		`SELECT ${period} AS period,
		        to_char(timezone('America/Caracas', s.created_at), 'YYYY-MM-DD HH24:MI') AS issued_at,
		        t.rif_number, t.company_name, s.fee_code, f.concept, s.uuid_code,
		        s.amount_eur::text AS amount_eur, s.amount_ved::text AS amount_ved, s.status
		 FROM electronic_stamps s
		 JOIN taxpayers t ON t.id = s.taxpayer_id
		 LEFT JOIN fiscal_stamp_fees f ON f.code = s.fee_code
		 WHERE ${where}
		 ORDER BY s.created_at`,
		params
	);
	return rows;
}

/**
 * @param {{ grain: string | null, from: string | null, to: string | null }} range
 */
async function loadStampSeries(range) {
	const params = [];
	const where = stampDateClause(range, params);
	const period = bucketExpr(range.grain, 's.created_at');
	const [totals, buckets] = await Promise.all([
		getPool().query(
			`SELECT COUNT(*) FILTER (WHERE s.status IN ('ACTIVO', 'CONSUMIDO'))::int AS sold,
			        COUNT(DISTINCT s.taxpayer_id) FILTER (WHERE s.status IN ('ACTIVO', 'CONSUMIDO'))::int AS users,
			        COALESCE(SUM(s.amount_ved) FILTER (WHERE s.status IN ('ACTIVO', 'CONSUMIDO')), 0)::text AS total_ved
			 FROM electronic_stamps s
			 WHERE ${where}`,
			params
		),
		getPool().query(
			`SELECT ${period} AS bucket,
			        COUNT(*)::int AS stamps,
			        COUNT(DISTINCT s.taxpayer_id)::int AS users,
			        COALESCE(SUM(s.amount_ved) FILTER (WHERE s.status IN ('ACTIVO', 'CONSUMIDO')), 0)::text AS total_ved
			 FROM electronic_stamps s
			 WHERE ${where}
			 GROUP BY 1
			 ORDER BY 1`,
			params
		)
	]);
	const grain = range.grain ?? 'month';
	return {
		grain,
		periodLabel: PERIOD_LABEL[grain],
		from: range.from,
		to: range.to,
		stampsSold: totals.rows[0].sold,
		usersServed: totals.rows[0].users,
		amountCollectedVed: money(totals.rows[0].total_ved),
		buckets: buckets.rows.map((row) => ({
			label: row.bucket,
			stamps: row.stamps,
			users: row.users,
			totalVed: money(row.total_ved)
		}))
	};
}

/** @param {{ bucket: string, tax_type: string, total_ved: string }[]} rows */
function bucketList(rows) {
	/** @type {Map<string, Map<string, string>>} */
	const groups = new Map();
	for (const row of rows) {
		const bucket = groups.get(row.bucket) ?? new Map();
		bucket.set(row.tax_type, row.total_ved);
		groups.set(row.bucket, bucket);
	}
	return [...groups.entries()].map(([label, amounts]) => {
		const byBranch = branchTotals(
			[...amounts.entries()].map(([tax_type, total_ved]) => ({ tax_type, total_ved }))
		);
		return {
			label,
			totalVed: sumMoney(byBranch.map((branch) => branch.totalVed)),
			byBranch
		};
	});
}

/**
 * @param {{ tax_type: string, total_ved: string }[]} rows
 */
function branchTotals(rows) {
	const amounts = new Map(rows.map((row) => [row.tax_type, row.total_ved]));
	return BRANCHES.map((branch) => ({
		taxType: branch.taxType,
		label: branch.label,
		totalVed: money(amounts.get(branch.taxType) ?? '0')
	}));
}

/** @param {string[]} values */
function sumMoney(values) {
	const cents = values.reduce((total, value) => total + toCents(value), 0);
	const sign = cents < 0 ? '-' : '';
	const abs = Math.abs(cents);
	return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

/** @param {string} value */
function toCents(value) {
	const text = formatFixed(value, 2);
	const negative = text.startsWith('-');
	const digits = text.replace('-', '').replace('.', '');
	return (negative ? -1 : 1) * Number(digits);
}

/** @param {string | null | undefined} value */
function money(value) {
	return formatFixed(value ?? '0', 2);
}

/** @param {unknown} value */
function iso(value) {
	if (!value) return null;
	const date = value instanceof Date ? value : new Date(String(value));
	return date.toISOString();
}
