const BANNED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_DEPTH = 24;

/**
 * Recorre lo que llegó del cliente y rechaza nulos, claves que cambian
 * el prototipo y estructuras demasiado profundas.
 * @param {unknown} value
 * @param {number} [depth]
 * @returns {string | null}
 */
export function untrustedProblem(value, depth = 0) {
	if (depth > MAX_DEPTH) return 'demasiado anidado';
	if (typeof value === 'string') return value.includes('\0') ? 'carácter nulo' : null;
	if (Array.isArray(value)) {
		for (const item of value) {
			const problem = untrustedProblem(item, depth + 1);
			if (problem) return problem;
		}
		return null;
	}
	if (!value || typeof value !== 'object') return null;
	for (const key of Object.keys(value)) {
		if (BANNED_KEYS.has(key)) return 'campo no permitido';
		const problem = untrustedProblem(/** @type {Record<string, unknown>} */ (value)[key], depth + 1);
		if (problem) return problem;
	}
	return null;
}

/** Deja una ruta apta para un mensaje. Si trae marcas, no se devuelve. */
export function safeRouteLabel(method, path) {
	const label = `${method} ${path}`.slice(0, 160);
	return /^[A-Z]{3,8} [\w\-./]*$/.test(label) ? label : null;
}
