/** Cabeceras del sitio. El HTML lo escapa Svelte; aquí se cierra el marco y el tipo. */
const WEB_SECURITY_HEADERS = {
	'X-Content-Type-Options': 'nosniff',
	'X-Frame-Options': 'DENY',
	'Referrer-Policy': 'no-referrer',
	'X-DNS-Prefetch-Control': 'off',
	'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
	'Content-Security-Policy':
		"base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'"
};

/** @param {Headers} headers */
export function applyWebSecurityHeaders(headers) {
	for (const [name, value] of Object.entries(WEB_SECURITY_HEADERS)) {
		headers.set(name, value);
	}
}
