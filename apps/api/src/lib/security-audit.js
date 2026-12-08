import { durationToMs } from './duration.js';
import { env } from '../config/env.js';
import { requestMeta } from './request-meta.js';

const GROUP_MS = 10 * 60 * 1000;
const GROUP_TYPES = new Set([
	'agente_escaneo',
	'recorrido_directorio',
	'inclusion_archivo',
	'inyeccion_sql',
	'script_cruzado',
	'comando',
	'escaneo_panel',
	'archivo_sensible'
]);

const MESSAGES = {
	ingreso: 'Ingreso correcto.',
	ingreso_fallido: 'Intento de ingreso rechazado.',
	acceso_denegado: 'Acceso denegado.',
	agente_escaneo: 'El navegador se identifica como una herramienta de barrido.',
	recorrido_directorio: 'La ruta intenta salir de la carpeta pública.',
	inclusion_archivo: 'La ruta pide leer un recurso por un envoltorio de archivo.',
	inyeccion_sql: 'La consulta trae marcas de una consulta alterada.',
	script_cruzado: 'La consulta trae marcas de un script incrustado.',
	comando: 'La consulta trae marcas de una orden del sistema.',
	escaneo_panel: 'Pide un panel que este sistema no tiene.',
	archivo_sensible: 'Pide un archivo de configuración, respaldo o secreto.'
};

/**
 * @param {{ path?: string, query?: string, userAgent?: string }} input
 */
export function classifySecurityProbe(input) {
	const path = String(input.path ?? '');
	const query = String(input.query ?? '');
	const agent = String(input.userAgent ?? '');
	if (/\.(png|jpe?g|gif|webp|svg|css|js|map|woff2?|ico)$/i.test(path)) return null;
	if (/\/(vendor|node_modules|static)\//i.test(path)) return null;
	if (/sqlmap|nikto|nmap|masscan|zgrab|nuclei|dirbuster|gobuster|wpscan|acunetix|nessus|openvas|burpsuite/i.test(agent)) {
		return 'agente_escaneo';
	}
	if (/\.\.|%2e%2e|\/\.\.\//i.test(path)) return 'recorrido_directorio';
	if (/php:\/\/|file:\/\/|expect:\/\/|data:\/\//i.test(`${path} ${query}`)) return 'inclusion_archivo';
	if (/(\bunion\b|\binformation_schema\b|;\s*drop\b|'\s*or\s+'|\bselect\b.+\bfrom\b)/i.test(query)) {
		return 'inyeccion_sql';
	}
	if (/<script|javascript:|onerror=|onload=/i.test(query)) return 'script_cruzado';
	if (/[;&|`]|%0a|cmd\.exe|\/bin\/sh/i.test(query)) return 'comando';
	if (/\/(wp-admin|wp-login|phpmyadmin|adminer|manager\/html|actuator|cgi-bin)/i.test(path)) {
		return 'escaneo_panel';
	}
	if (/\.(env|git|sql|bak|ini|ya?ml|pem|key)(\b|$)|\/\.env|\/\.git|web\.config|id_rsa/i.test(path)) {
		return 'archivo_sensible';
	}
	return null;
}

/**
 * No interrumpe la petición si la tabla no existe o el insert falla.
 * @param {import('pg').Pool | import('pg').PoolClient} db
 * @param {{
 *   tipo: string,
 *   mensaje?: string,
 *   userId?: string | null,
 *   ip?: string | null,
 *   agente?: string | null,
 *   metodo?: string | null,
 *   url?: string | null,
 *   ruta?: string | null,
 *   recurso?: string | null,
 *   identificador?: string | null,
 *   datos?: Record<string, unknown>
 * }} event
 */
export async function recordSecurityEvent(db, event) {
	try {
		const tipo = event.tipo;
		const mensaje = event.mensaje || MESSAGES[tipo] || tipo;
		const datos = event.datos ?? {};
		if (GROUP_TYPES.has(tipo) && event.ip) {
			const recent = await db.query(
				`SELECT id, datos
				 FROM auditoria_seguridad
				 WHERE tipo = $1 AND ip = $2 AND hasta > CURRENT_TIMESTAMP - INTERVAL '10 minutes'
				 ORDER BY hasta DESC
				 LIMIT 1`,
				[tipo, event.ip]
			);
			const row = recent.rows[0];
			if (row) {
				const previous = row.datos && typeof row.datos === 'object' ? row.datos : {};
				const rutas = Array.isArray(previous.rutas) ? previous.rutas.map(String) : [];
				const ruta = event.ruta || event.url || '';
				if (ruta && !rutas.includes(ruta) && rutas.length < 200) rutas.push(ruta);
				await db.query(
					`UPDATE auditoria_seguridad
					 SET cantidad = cantidad + 1,
					     hasta = CURRENT_TIMESTAMP,
					     datos = $2::jsonb,
					     mensaje = $3
					 WHERE id = $1`,
					[row.id, JSON.stringify({ ...previous, rutas, cantidadRutas: rutas.length }), mensaje]
				);
				return;
			}
			datos.rutas = event.ruta ? [event.ruta] : [];
		}
		await db.query(
			`INSERT INTO auditoria_seguridad (
				user_id, tipo, mensaje, ip, agente, metodo, url, ruta, recurso, identificador, datos, desde, hasta
			) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
			[
				event.userId ?? null,
				tipo,
				mensaje,
				event.ip ?? null,
				event.agente ?? null,
				event.metodo ?? null,
				event.url ?? null,
				event.ruta ?? null,
				event.recurso ?? null,
				event.identificador ?? null,
				JSON.stringify(datos)
			]
		);
	} catch (err) {
		if (err && typeof err === 'object' && 'code' in err && err.code === '42P01') return;
		console.error('[api] auditoría de seguridad:', err);
	}
}

/** @param {import('express').Request} req */
export function securityRequest(req) {
	const meta = requestMeta(req);
	const url = String(req.originalUrl || req.url || req.path || '').split('?')[0];
	return {
		ip: meta.ipAddress,
		agente: meta.userAgent,
		metodo: req.method,
		url,
		ruta: req.path || url,
		recurso: req.baseUrl || null
	};
}

/** @param {import('express').Request} req @param {number} status */
export async function noteSecurityStatus(db, req, status) {
	const base = securityRequest(req);
	if (status === 403) {
		await recordSecurityEvent(db, {
			...base,
			tipo: 'acceso_denegado',
			userId: req.user?.id ?? null,
			datos: { ruta: base.ruta }
		});
		return;
	}
	if (status !== 404) return;
	const tipo = classifySecurityProbe({
		path: base.ruta,
		query: String(req.originalUrl || '').split('?')[1] ?? '',
		userAgent: base.agente || ''
	});
	if (!tipo) return;
	await recordSecurityEvent(db, { ...base, tipo, userId: req.user?.id ?? null });
}

export function sessionWindowMs() {
	return durationToMs(env.JWT_EXPIRES_IN) ?? GROUP_MS;
}
