import { getPool } from '../../db/pool.js';
import { sessionWindowMs } from '../../lib/security-audit.js';

/** @param {string | null | undefined} agent */
function equipo(agent) {
	if (!agent) return 'Sin agente';
	const mobile = /mobile|android|iphone|ipad/i.test(agent);
	const browser = /edg\//i.test(agent)
		? 'Edge'
		: /chrome|crios/i.test(agent)
			? 'Chrome'
			: /firefox/i.test(agent)
				? 'Firefox'
				: /safari/i.test(agent)
					? 'Safari'
					: 'Otro';
	const system = /windows/i.test(agent)
		? 'Windows'
		: /android/i.test(agent)
			? 'Android'
			: /iphone|ipad|mac os/i.test(agent)
				? 'Apple'
				: /linux/i.test(agent)
					? 'Linux'
					: 'Otro';
	return `${browser} · ${system} · ${mobile ? 'Móvil' : 'Escritorio'}`;
}

/** @param {Record<string, any>} row */
function present(row) {
	return {
		id: row.id,
		userId: row.user_id,
		usuario: row.email || 'Sin sesión / sistema',
		tipo: row.tipo,
		mensaje: row.mensaje,
		ip: row.ip,
		agente: row.agente,
		equipo: equipo(row.agente),
		metodo: row.metodo,
		url: row.url,
		ruta: row.ruta,
		recurso: row.recurso,
		identificador: row.identificador,
		datos: row.datos ?? {},
		cantidad: row.cantidad,
		desde: row.desde,
		hasta: row.hasta
	};
}

function range(query) {
	const from = typeof query.from === 'string' && query.from ? query.from : null;
	const to = typeof query.to === 'string' && query.to ? query.to : null;
	return [from, to];
}

export async function overview(req, res) {
	const [from, to] = range(req.query);
	const pool = getPool();
	const counts = await pool.query(
		`SELECT tipo, COUNT(*)::int AS total
		 FROM auditoria_seguridad
		 WHERE ($1::date IS NULL OR desde::date >= $1::date)
		   AND ($2::date IS NULL OR desde::date <= $2::date)
		   AND tipo IN ('ingreso', 'ingreso_fallido', 'acceso_denegado')
		 GROUP BY tipo`,
		[from, to]
	);
	const sessions = await pool.query(
		`SELECT COUNT(DISTINCT user_id)::int AS total
		 FROM auditoria_seguridad
		 WHERE tipo = 'ingreso'
		   AND user_id IS NOT NULL
		   AND hasta > CURRENT_TIMESTAMP - ($1::bigint * INTERVAL '1 millisecond')`,
		[sessionWindowMs()]
	);
	const alerts = await pool.query(
		`SELECT s.*, u.email
		 FROM auditoria_seguridad s
		 LEFT JOIN users u ON u.id = s.user_id
		 WHERE s.tipo <> 'ingreso'
		 ORDER BY s.hasta DESC
		 LIMIT 30`
	);
	const byType = Object.fromEntries(counts.rows.map((row) => [row.tipo, row.total]));
	res.json({
		ingresos: byType.ingreso ?? 0,
		ingresosFallidos: byType.ingreso_fallido ?? 0,
		accesosDenegados: byType.acceso_denegado ?? 0,
		sesionesActivas: sessions.rows[0]?.total ?? 0,
		alertas: alerts.rows.map(present)
	});
}

export async function listEvents(req, res) {
	const [from, to] = range(req.query);
	const tipo = typeof req.query.tipo === 'string' && req.query.tipo ? req.query.tipo : null;
	const ip = typeof req.query.ip === 'string' && req.query.ip ? req.query.ip : null;
	const { rows } = await getPool().query(
		`SELECT s.*, u.email
		 FROM auditoria_seguridad s
		 LEFT JOIN users u ON u.id = s.user_id
		 WHERE ($1::date IS NULL OR s.desde::date >= $1::date)
		   AND ($2::date IS NULL OR s.desde::date <= $2::date)
		   AND ($3::text IS NULL OR s.tipo = $3)
		   AND ($4::text IS NULL OR s.ip = $4)
		 ORDER BY s.hasta DESC
		 LIMIT 200`,
		[from, to, tipo, ip]
	);
	res.json({ eventos: rows.map(present) });
}
