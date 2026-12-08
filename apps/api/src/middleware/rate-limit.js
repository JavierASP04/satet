import { ERROR_CODES } from '@satet/shared';
import { HttpError } from '../lib/http.js';

/** @type {Map<string, number[]>} */
const buckets = new Map();

export function resetRateLimits() {
	buckets.clear();
}

/**
 * Ventana fija en memoria, por proceso. La clave la arma quien usa el límite.
 * @param {{ windowMs: number, max: number, key: (req: import('express').Request) => string }} options
 */
export function rateLimit(options) {
	return (req, res, next) => {
		const now = Date.now();
		const id = options.key(req);
		const hits = (buckets.get(id) ?? []).filter((at) => now - at < options.windowMs);
		if (hits.length >= options.max) {
			const retry = Math.ceil((options.windowMs - (now - hits[0])) / 1000);
			res.setHeader('Retry-After', String(Math.max(retry, 1)));
			next(
				new HttpError(
					429,
					ERROR_CODES.RATE_LIMITED,
					'Demasiados intentos. Espera un momento e inténtalo de nuevo.'
				)
			);
			return;
		}
		hits.push(now);
		buckets.set(id, hits);
		if (buckets.size > 4000) {
			for (const [name, times] of buckets) {
				const last = times.at(-1) ?? 0;
				if (now - last > 60 * 60 * 1000) buckets.delete(name);
			}
		}
		next();
	};
}
