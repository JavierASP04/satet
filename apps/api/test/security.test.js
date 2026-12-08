import './env-setup.js';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { describe, it, after } from 'node:test';
import { DOC_TYPES, ERROR_CODES, PERMISSIONS, ROLES, hasPermission } from '@satet/shared';
import { createApp } from '../src/app.js';
import { closePool } from '../src/db/pool.js';
import { productionSecretProblems } from '../src/config/env.js';
import { errorHandler } from '../src/middleware/error-handler.js';
import { authorize } from '../src/middleware/authorize.js';
import { rateLimit, resetRateLimits } from '../src/middleware/rate-limit.js';
import { securityHeaders } from '../src/middleware/security-headers.js';
import { loginSchema, registerSchema } from '../src/modules/auth/auth.schema.js';
import {
	clearSessionCookie,
	readSessionToken,
	sessionUserId,
	setSessionCookie,
	signSessionToken,
	verifySessionToken
} from '../src/modules/auth/session.js';
import { errorBody } from '../src/lib/http.js';
import { hashPassword, verifyPassword } from '../src/lib/passwords.js';
import { requestMeta } from '../src/lib/request-meta.js';
import { classifySecurityProbe } from '../src/lib/security-audit.js';
import { safeRouteLabel, untrustedProblem } from '../src/lib/untrusted.js';
import { buildXlsx } from '../src/lib/xlsx.js';

const P = PERMISSIONS;

/** Operaciones reales y el permiso que exige su ruta. null = cualquier sesión vigente. */
const OPERATIONS = [
	['GET', '/taxpayers/profile', P.PERFIL_GESTIONAR],
	['PUT', '/taxpayers/profile', P.PERFIL_GESTIONAR],
	['GET', '/taxpayers/alerts', null],
	['GET', '/taxpayers/pending', P.CONTRIBUYENTES_APROBAR],
	['PATCH', '/taxpayers/:id/approve', P.CONTRIBUYENTES_APROBAR],
	['GET', '/users/funcionarios', P.USUARIOS_CREAR],
	['POST', '/users/funcionarios', P.USUARIOS_CREAR],
	['GET', '/mining/tax-rates', null],
	['PUT', '/mining/tax-rates', P.ALICUOTAS_GESTIONAR],
	['POST', '/mining/declarations', P.DECLARACIONES_CREAR],
	['GET', '/mining/declarations/my', P.DECLARACIONES_CREAR],
	['GET', '/mining/declarations/pending', P.DECLARACIONES_RESOLVER],
	['GET', '/mining/declarations/:id', null],
	['GET', '/mining/declarations/:id/pdf', null],
	['POST', '/mining/declarations/:id/resolve', P.DECLARACIONES_RESOLVER],
	['GET', '/mining/extemporaneous', P.DECLARACIONES_SUPERVISAR],
	['POST', '/royalties', P.DECLARACIONES_CREAR],
	['GET', '/royalties/my', P.DECLARACIONES_CREAR],
	['GET', '/royalties/pending', P.DECLARACIONES_RESOLVER],
	['POST', '/royalties/:id/instruct', P.DECLARACIONES_RESOLVER],
	['POST', '/royalties/:id/pay', P.DECLARACIONES_CREAR],
	['GET', '/royalties/:id/pdf', null],
	['POST', '/royalties/:id/resolve', P.DECLARACIONES_RESOLVER],
	['GET', '/bank-accounts', null],
	['POST', '/bank-accounts', P.CUENTAS_GESTIONAR],
	['PATCH', '/bank-accounts/:id', P.CUENTAS_GESTIONAR],
	['DELETE', '/bank-accounts/:id', P.CUENTAS_GESTIONAR],
	['GET', '/banks', null],
	['GET', '/banks/operations', P.BANCOS_GESTIONAR],
	['PATCH', '/banks/operations/:id', P.BANCOS_GESTIONAR],
	['POST', '/banks/verify', P.PAGOS_CONCILIAR],
	['PATCH', '/banks/:code', P.BANCOS_GESTIONAR],
	['POST', '/one-per-thousand/batch', P.DECLARACIONES_CREAR],
	['POST', '/one-per-thousand/single', P.DECLARACIONES_CREAR],
	['GET', '/one-per-thousand/list', null],
	['GET', '/one-per-thousand/filings/:id/pdf', null],
	['POST', '/one-per-thousand/filings/:id/resolve', P.DECLARACIONES_RESOLVER],
	['GET', '/stamps/fees', P.TIMBRES_COMPRAR],
	['GET', '/stamps/issued', P.TIMBRES_COMPRAR],
	['POST', '/stamps/purchase', P.TIMBRES_COMPRAR],
	['GET', '/stamps/pending', P.TIMBRES_RESOLVER],
	['GET', '/stamps/mine', P.TIMBRES_COMPRAR],
	['GET', '/stamps/:uuid', P.TIMBRES_COMPRAR],
	['POST', '/stamps/:uuid/resolve', P.TIMBRES_RESOLVER],
	['GET', '/stamps/:uuid/pdf', P.TIMBRES_COMPRAR],
	['GET', '/bcv-rate/history', null],
	['GET', '/bcv-rate/current', P.TIMBRES_COMPRAR],
	['POST', '/payments/upload', P.PAGOS_REGISTRAR],
	['GET', '/payments/pending', P.PAGOS_CONCILIAR],
	['GET', '/payments/mine', P.PAGOS_REGISTRAR],
	['GET', '/payments/:id', null],
	['GET', '/payments/:id/voucher', null],
	['PATCH', '/payments/:id/verify', P.PAGOS_CONCILIAR],
	['PATCH', '/payments/:id/reject', P.PAGOS_CONCILIAR],
	['GET', '/reports/revenue-summary', P.DASHBOARD_POA],
	['GET', '/reports/export/excel', P.DASHBOARD_POA],
	['GET', '/reports/export/pdf', P.DASHBOARD_POA],
	['GET', '/reports/export/stamps/excel', P.DASHBOARD_POA],
	['GET', '/reports/export/stamps/pdf', P.DASHBOARD_POA],
	['GET', '/audit/logs', P.AUDITORIA_CONSULTAR],
	['GET', '/security-audit/overview', P.AUDITORIA_SEGURIDAD],
	['GET', '/security-audit/events', P.AUDITORIA_SEGURIDAD]
];

const ACTORS = [
	['anónimo', null],
	['contribuyente', ROLES.CONTRIBUYENTE],
	['persona natural', ROLES.PERSONA_NATURAL],
	['recaudación', ROLES.ANALISTA_RECAUDACION],
	['fiscalización', ROLES.FISCALIZACION],
	['administrador', ROLES.ADMIN_SISTEMA],
	['tesorería fuera de la matriz', 'ANALISTA_TESORERIA'],
	['rol inventado', 'INTRUSO'],
	['rol en minúsculas', 'contribuyente']
];

/**
 * @param {string | null} role
 * @param {string | null} permission
 */
function decide(role, permission) {
	if (!permission) return role ? 200 : 401;
	const req = {};
	if (role) {
		req.user = {
			id: '00000000-0000-4000-8000-0000000000aa',
			email: 'caso@satet.test',
			role,
			isActive: true
		};
	}
	let status = 200;
	authorize(permission)(req, {}, (err) => {
		status = err ? err.status : 200;
	});
	return status;
}

/**
 * @param {string | null} role
 * @param {string | null} permission
 */
function expected(role, permission) {
	if (!role) return 401;
	if (!permission) return 200;
	return hasPermission(role, permission) ? 200 : 403;
}

const contributor = {
	email: 'nuevo@satet.test',
	password: 'clave-segura1',
	accountKind: ROLES.CONTRIBUYENTE,
	docType: DOC_TYPES.RIF_JURIDICO,
	rifNumber: 'J-12345678-9',
	companyName: 'Mina de prueba',
	fiscalAddress: 'Calle 1',
	phoneNumber: '04141234567',
	legalRepresentativeName: 'Ana Pérez',
	legalRepresentativeDna: 'V-12345678'
};

describe('matriz de acceso por rol', () => {
	for (const [method, path, permission] of OPERATIONS) {
		for (const [actor, role] of ACTORS) {
			it(`${actor} ${method} ${path}`, () => {
				assert.equal(decide(role, permission), expected(role, permission));
			});
		}
	}

	it('cada permiso de la matriz está exigido por alguna ruta', () => {
		const used = new Set(OPERATIONS.map((entry) => entry[2]).filter(Boolean));
		for (const permission of Object.values(PERMISSIONS)) {
			assert.equal(used.has(permission), true, permission);
		}
	});

	it('el administrador cubre todos los permisos y recaudación no gestiona claves', () => {
		for (const permission of Object.values(PERMISSIONS)) {
			assert.equal(hasPermission(ROLES.ADMIN_SISTEMA, permission), true);
		}
		assert.equal(hasPermission(ROLES.ANALISTA_RECAUDACION, P.BANCOS_GESTIONAR), false);
		assert.equal(hasPermission(ROLES.ANALISTA_RECAUDACION, P.USUARIOS_CREAR), false);
		assert.equal(hasPermission(ROLES.CONTRIBUYENTE, P.PAGOS_CONCILIAR), false);
		assert.equal(hasPermission(ROLES.PERSONA_NATURAL, P.DECLARACIONES_CREAR), false);
		assert.equal(hasPermission(ROLES.FISCALIZACION, P.DASHBOARD_POA), false);
	});
});

describe('registro y contraseña', () => {
	const rejected = [
		['sin cuerpo', null],
		['correo vacío', { ...contributor, email: '' }],
		['correo sin arroba', { ...contributor, email: 'no-es-correo' }],
		['contraseña corta', { ...contributor, password: '1234567' }],
		['contraseña de 73', { ...contributor, password: `a1${'a'.repeat(71)}` }],
		['contraseña sin número', { ...contributor, password: 'clavesegura' }],
		['contraseña sin letra', { ...contributor, password: '12345678' }],
		['rol administrador', { ...contributor, accountKind: ROLES.ADMIN_SISTEMA }],
		['rol recaudación', { ...contributor, accountKind: ROLES.ANALISTA_RECAUDACION }],
		['rol fiscalización', { ...contributor, accountKind: ROLES.FISCALIZACION }],
		['RIF sin formato', { ...contributor, rifNumber: '123' }],
		['RIF con letra no admitida', { ...contributor, rifNumber: 'E-12345678-9' }],
		['sin razón social', { ...contributor, companyName: '   ' }],
		['documento de cédula en jurídico', { ...contributor, docType: DOC_TYPES.CEDULA }]
	];

	for (const [name, body] of rejected) {
		it(`rechaza el registro: ${name}`, () => {
			assert.equal(registerSchema.safeParse(body).success, false);
		});
	}

	it('registra contribuyente y descarta un rol colado en otro campo', () => {
		const parsed = registerSchema.safeParse({ ...contributor, role: ROLES.ADMIN_SISTEMA });
		assert.equal(parsed.success, true);
		if (!parsed.success) return;
		assert.equal(parsed.data.accountKind, ROLES.CONTRIBUYENTE);
		assert.equal('role' in parsed.data, false);
	});

	it('registra persona natural y no la convierte en contribuyente minero', () => {
		const parsed = registerSchema.safeParse({
			email: 'natural@satet.test',
			password: 'clave-segura1',
			accountKind: ROLES.PERSONA_NATURAL,
			docType: DOC_TYPES.CEDULA,
			documentNumber: 'V-12345678',
			givenNames: 'Luis',
			surnames: 'Rojas',
			birthDate: '1990-05-02',
			phoneNumber: '04141234567'
		});
		assert.equal(parsed.success, true);
		if (!parsed.success) return;
		assert.equal(parsed.data.accountKind, ROLES.PERSONA_NATURAL);
		assert.equal(parsed.data.docType, DOC_TYPES.CEDULA);
	});

	const logins = [
		['correo inválido', { email: 'no', password: 'clave-segura' }, false],
		['sin contraseña', { email: 'ana@satet.test', password: '' }, false],
		['contraseña enorme', { email: 'ana@satet.test', password: 'a'.repeat(73) }, false],
		['válido', { email: 'Ana@Satet.Test', password: 'x' }, true]
	];
	for (const [name, body, ok] of logins) {
		it(`ingreso ${name}`, () => {
			const parsed = loginSchema.safeParse(body);
			assert.equal(parsed.success, ok);
			if (ok && parsed.success) assert.equal(parsed.data.email, 'ana@satet.test');
		});
	}

	it('la clave correcta coincide y la ausente no', async () => {
		const hash = await hashPassword('clave-segura');
		assert.equal(await verifyPassword('clave-segura', hash), true);
		assert.equal(await verifyPassword('otra-clave', hash), false);
		assert.equal(await verifyPassword('clave-segura', null), false);
	});
});

describe('sesión', () => {
	it('firma y lee el identificador, y rechaza otro secreto o el algoritmo none', () => {
		const userId = '00000000-0000-4000-8000-0000000000aa';
		const token = signSessionToken(userId);
		assert.equal(sessionUserId(verifySessionToken(token)), userId);
		assert.equal(sessionUserId({ sub: 'no-es-un-usuario' }), null);
		assert.throws(() => verifySessionToken(`${token}x`));
		const none = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
		const body = Buffer.from(JSON.stringify({ sub: userId })).toString('base64url');
		assert.throws(() => verifySessionToken(`${none}.${body}.`));
		const foreign = jwt.sign({ sub: userId }, 'test-secret', { algorithm: 'HS256' });
		assert.throws(() => verifySessionToken(foreign));
	});

	it('la cookie es httpOnly y no se lee de otro nombre', () => {
		const jar = { cookie() {}, clearCookie() {} };
		setSessionCookie(jar, 'token-de-prueba');
		clearSessionCookie(jar);
		const written = [];
		const response = {
			cookie(name, value, options) {
				written.push({ name, value, options });
			},
			clearCookie(name, options) {
				written.push({ cleared: name, options });
			}
		};
		setSessionCookie(response, 'abc');
		assert.equal(written[0].options.httpOnly, true);
		assert.equal(written[0].options.sameSite, 'lax');
		assert.equal(readSessionToken({ headers: { cookie: 'otra=abc' } }), null);
		assert.equal(readSessionToken({ headers: { cookie: 'satet_session=abc' } }), 'abc');
		assert.equal(readSessionToken({ headers: {} }), null);
	});
});

describe('límite de intentos', () => {
	after(() => resetRateLimits());

	it('bloquea el sexto ingreso de la misma cuenta y no el de otra', () => {
		resetRateLimits();
		const limit = rateLimit({
			windowMs: 60_000,
			max: 5,
			key: (req) => `login|${requestMeta(req).ipAddress}|${req.body.email}`
		});
		const req = {
			body: { email: 'ana@satet.test' },
			ip: '10.0.0.8',
			socket: { remoteAddress: '10.0.0.8' },
			get() {
				return 'prueba';
			}
		};
		let blocked = 0;
		for (let attempt = 0; attempt < 7; attempt += 1) {
			const res = { setHeader() {} };
			limit(req, res, (err) => {
				if (err) blocked += 1;
			});
		}
		assert.equal(blocked, 2);
		let other = 200;
		limit({ ...req, body: { email: 'otra@satet.test' } }, { setHeader() {} }, (err) => {
			other = err ? err.status : 200;
		});
		assert.equal(other, 200);
	});

	it('no usa X-Forwarded-For como dirección del cliente', () => {
		const meta = requestMeta({
			ip: '10.0.0.8',
			socket: { remoteAddress: '10.0.0.8' },
			headers: { 'x-forwarded-for': '1.2.3.4' },
			get(name) {
				return name === 'user-agent' ? 'prueba' : undefined;
			}
		});
		assert.equal(meta.ipAddress, '10.0.0.8');
	});
});

describe('cabeceras y errores', () => {
	it('la API no revela el motor y no guarda respuestas en caché', async () => {
		const app = createApp();
		const server = app.listen(0, '127.0.0.1');
		try {
			await new Promise((resolve, reject) => {
				server.once('listening', resolve);
				server.once('error', reject);
			});
			const address = server.address();
			if (!address || typeof address === 'string') throw new Error('Sin puerto.');
			const response = await fetch(`http://127.0.0.1:${address.port}/api/v1/ruta-inexistente`);
			assert.equal(response.status, 404);
			assert.equal(response.headers.get('x-powered-by'), null);
			assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
			assert.equal(response.headers.get('x-frame-options'), 'DENY');
			assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
			assert.equal(response.headers.get('cache-control'), 'no-store');
			assert.equal(response.headers.get('etag'), null);
			assert.equal(response.headers.get('strict-transport-security'), null);
			assert.match(response.headers.get('content-security-policy') ?? '', /frame-ancestors 'none'/);
			const body = await response.json();
			assert.equal(body.error.code, ERROR_CODES.NOT_FOUND);
		} finally {
			await new Promise((resolve) => server.close(resolve));
		}
	});

	it('el sexto ingreso de la misma cuenta responde 429 y un cuerpo enorme responde 413', async () => {
		resetRateLimits();
		const app = createApp();
		const server = app.listen(0, '127.0.0.1');
		try {
			await new Promise((resolve, reject) => {
				server.once('listening', resolve);
				server.once('error', reject);
			});
			const address = server.address();
			if (!address || typeof address === 'string') throw new Error('Sin puerto.');
			const url = `http://127.0.0.1:${address.port}/api/v1/auth/login`;
			let last;
			for (let attempt = 0; attempt < 6; attempt += 1) {
				last = await fetch(url, {
					method: 'POST',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify({ email: 'no', password: 'x' })
				});
			}
			assert.equal(last.status, 429);
			const blocked = await last.json();
			assert.equal(blocked.error.code, ERROR_CODES.RATE_LIMITED);
			const other = await fetch(url, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ email: 'otra', password: 'x' })
			});
			assert.equal(other.status, 400);
			const huge = await fetch(url, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ email: 'ana@satet.test', password: 'x'.repeat(9000) })
			});
			assert.equal(huge.status, 413);
			const payload = await huge.json();
			assert.equal(payload.error.message, 'La solicitud es demasiado grande.');
		} finally {
			await new Promise((resolve) => server.close(resolve));
		}
	});

	it('un fallo interno no devuelve el detalle', () => {
		let body;
		const res = {
			status(code) {
				this.code = code;
				return this;
			},
			json(payload) {
				body = payload;
			}
		};
		errorHandler(new Error('password=secreto stack'), { path: '/x', originalUrl: '/x' }, res, () => {});
		assert.equal(res.code, 500);
		assert.equal(body.error.code, ERROR_CODES.INTERNAL_ERROR);
		assert.equal(JSON.stringify(body).includes('secreto'), false);
	});

	it('el middleware de cabeceras deja pasar la petición', () => {
		let passed = false;
		const headers = {};
		securityHeaders(
			{},
			{
				setHeader(name, value) {
					headers[name] = value;
				}
			},
			() => {
				passed = true;
			}
		);
		assert.equal(passed, true);
		assert.equal(headers['X-Content-Type-Options'], 'nosniff');
	});
});

describe('configuración de producción', () => {
	const strong = { NODE_ENV: 'production', JWT_SECRET: 'a'.repeat(32), SESSION_COOKIE_SECURE: true };
	const cases = [
		['desarrollo con secreto corto', { ...strong, NODE_ENV: 'development', JWT_SECRET: 'dev-only-secret', SESSION_COOKIE_SECURE: false }, 0],
		['pruebas', { ...strong, NODE_ENV: 'test', JWT_SECRET: 'test-secret', SESSION_COOKIE_SECURE: false }, 0],
		['producción correcta', strong, 0],
		['secreto de desarrollo', { ...strong, JWT_SECRET: 'dev-only-secret' }, 1],
		['secreto corto', { ...strong, JWT_SECRET: 'corta' }, 1],
		['cookie insegura', { ...strong, SESSION_COOKIE_SECURE: false }, 1],
		['secreto y cookie malos', { ...strong, JWT_SECRET: 'dev-only-secret', SESSION_COOKIE_SECURE: false }, 2]
	];
	for (const [name, config, count] of cases) {
		it(name, () => {
			assert.equal(productionSecretProblems(config).length, count);
		});
	}
});

describe('entrada y salida', () => {
	it('rechaza nulos, claves de prototipo y objetos demasiado hondos', () => {
		assert.equal(untrustedProblem({ email: 'ana@satet.test', password: 'x' }), null);
		assert.equal(untrustedProblem({ email: 'ana@satet.test\0' }), 'carácter nulo');
		const proto = JSON.parse('{"email":"ana@satet.test","__proto__":{"admin":true}}');
		assert.equal(untrustedProblem(proto), 'campo no permitido');
		assert.equal(/** @type {Record<string, unknown>} */ (Object.prototype).admin, undefined);
		let deep = { ok: true };
		for (let level = 0; level < 30; level += 1) deep = { child: deep };
		assert.equal(untrustedProblem(deep), 'demasiado anidado');
		assert.equal(safeRouteLabel('GET', '/api/v1/bancos'), 'GET /api/v1/bancos');
		assert.equal(safeRouteLabel('GET', '/api/v1/<script>'), null);
	});

	it('el error no devuelve el valor enviado ni marcas', () => {
		const body = errorBody('VALIDACION', 'hola <script>', {
			input: 'secreto',
			errors: ['<b>malo</b>'],
			properties: { nombre: { errors: ['muy largo'] } }
		});
		assert.equal(body.error.message, 'Datos inválidos.');
		assert.equal(JSON.stringify(body).includes('secreto'), false);
		assert.equal(JSON.stringify(body).includes('<'), false);
		assert.equal(body.error.details.properties.nombre.errors[0], 'muy largo');
	});

	it('el excel no abre una fórmula ni deja marcas', () => {
		const file = buildXlsx('Corte', [
			['=1+1', '<script>'],
			['-15,22', 'normal']
		]);
		const xml = file.toString('utf8');
		assert.equal(xml.includes('<script>'), false);
		assert.equal(xml.includes('&lt;script&gt;'), true);
		assert.match(xml, /'=1\+1/);
		assert.match(xml, /'-15,22/);
	});

	it('una ruta marcada no se refleja y un nulo no entra', async () => {
		const app = createApp();
		const server = app.listen(0, '127.0.0.1');
		try {
			await new Promise((resolve, reject) => {
				server.once('listening', resolve);
				server.once('error', reject);
			});
			const address = server.address();
			if (!address || typeof address === 'string') throw new Error('Sin puerto.');
			const base = `http://127.0.0.1:${address.port}`;
			const missing = await fetch(`${base}/api/v1/%3Cscript%3Ealert(1)%3C/script%3E`);
			assert.equal(missing.status, 404);
			const missingBody = await missing.json();
			assert.equal(missingBody.error.message, 'Ruta no encontrada.');
			assert.equal(JSON.stringify(missingBody).includes('script'), false);
			const tainted = await fetch(`${base}/api/v1/auth/login`, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: '{"email":"ana@satet.test","password":"x\\u0000"}'
			});
			assert.equal(tainted.status, 400);
			const taintedBody = await tainted.json();
			assert.equal(taintedBody.error.message, 'Datos inválidos.');
			assert.equal(JSON.stringify(taintedBody).includes('\\u0000'), false);
		} finally {
			await new Promise((resolve) => server.close(resolve));
		}
	});
});

describe('clasificación de sondas', () => {
	const probes = [
		['ruta normal', { path: '/api/v1/banks', query: '', userAgent: 'Mozilla' }, null],
		['imagen', { path: '/logo.png', query: '', userAgent: '' }, null],
		['herramienta de barrido', { path: '/', query: '', userAgent: 'sqlmap/1.0' }, 'agente_escaneo'],
		['salir de carpeta', { path: '/../.env', query: '', userAgent: '' }, 'recorrido_directorio'],
		['envoltorio de archivo', { path: '/', query: 'file:///etc/passwd', userAgent: '' }, 'inclusion_archivo'],
		['consulta alterada', { path: '/', query: "' or '1", userAgent: '' }, 'inyeccion_sql'],
		['script', { path: '/', query: '<script>alert(1)</script>', userAgent: '' }, 'script_cruzado'],
		['orden', { path: '/', query: 'a;id', userAgent: '' }, 'comando'],
		['panel ajeno', { path: '/wp-admin', query: '', userAgent: '' }, 'escaneo_panel'],
		['archivo de entorno', { path: '/.env', query: '', userAgent: '' }, 'archivo_sensible']
	];
	for (const [name, input, tipo] of probes) {
		it(name, () => {
			assert.equal(classifySecurityProbe(input), tipo);
		});
	}
});

after(async () => {
	await closePool();
});
