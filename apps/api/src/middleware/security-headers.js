import { env } from '../config/env.js';

/**
 * Cabeceras de una API JSON. No sustituyen la cookie httpOnly ni el control de acceso.
 */
export function securityHeaders(_req, res, next) {
	res.setHeader('X-Content-Type-Options', 'nosniff');
	res.setHeader('X-Frame-Options', 'DENY');
	res.setHeader('Referrer-Policy', 'no-referrer');
	res.setHeader('X-DNS-Prefetch-Control', 'off');
	res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
	res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
	res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
	res.setHeader('Cache-Control', 'no-store');
	res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
	if (env.SESSION_COOKIE_SECURE) {
		res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
	}
	next();
}
