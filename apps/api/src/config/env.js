import { z } from 'zod';
import { DEFAULT_SESSION_COOKIE } from '@satet/shared';
import { durationToMs } from '../lib/duration.js';

const envSchema = z.object({
	NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
	API_PORT: z.coerce.number().int().positive().default(4390),
	WEB_ORIGIN: z.url().default('http://localhost:5390'),
	DATABASE_URL: z.string().default('postgres://satet:satet@localhost:5433/satet'),
	REDIS_URL: z.string().default('redis://localhost:6380'),
	JWT_SECRET: z.string().min(1).default('dev-only-secret'),
	JWT_EXPIRES_IN: z
		.string()
		.default('8h')
		.refine((value) => durationToMs(value) !== null, {
			error: 'Use segundos enteros o un número con sufijo s, m, h o d (ejemplo: 8h).'
		}),
	SESSION_COOKIE_NAME: z.string().min(1).default(DEFAULT_SESSION_COOKIE),
	SESSION_COOKIE_SECURE: z
		.enum(['true', 'false'])
		.default('false')
		.transform((value) => value === 'true')
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
	console.error('[api] Variables de entorno inválidas:', z.prettifyError(parsed.error));
	process.exit(1);
}

/**
 * En producción no arranca con el secreto de desarrollo ni con la cookie en claro.
 * @param {{ NODE_ENV: string, JWT_SECRET: string, SESSION_COOKIE_SECURE: boolean }} config
 */
export function productionSecretProblems(config) {
	if (config.NODE_ENV !== 'production') return [];
	/** @type {string[]} */
	const problems = [];
	if (!config.JWT_SECRET || config.JWT_SECRET === 'dev-only-secret' || config.JWT_SECRET.length < 32) {
		problems.push('JWT_SECRET');
	}
	if (!config.SESSION_COOKIE_SECURE) problems.push('SESSION_COOKIE_SECURE');
	return problems;
}

const problems = productionSecretProblems(parsed.data);
if (problems.length) {
	console.error('[api] Configuración insegura en producción:', problems.join(', '));
	process.exit(1);
}

export const env = parsed.data;

/** Origen público del sitio. En el host, el QR debe abrir https://satet.me. */
export function publicWebOrigin() {
	const origin = String(env.WEB_ORIGIN || '').replace(/\/$/, '');
	if (env.NODE_ENV === 'production' && (!origin || /localhost|127\.0\.0\.1/i.test(origin))) {
		return 'https://satet.me';
	}
	return origin || 'http://localhost:5390';
}
