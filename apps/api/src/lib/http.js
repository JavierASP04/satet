import { ERROR_CODES } from '@satet/shared';

export class HttpError extends Error {
	/**
	 * @param {number} status
	 * @param {string} code
	 * @param {string} message
	 * @param {unknown} [details]
	 */
	constructor(status, code, message, details) {
		super(message);
		this.status = status;
		this.code = code;
		this.details = details;
	}
}

/** @param {unknown} value */
function publicText(value) {
	const text = String(value)
		.replace(/[\u0000-\u001F\u007F]/g, '')
		.slice(0, 180);
	return /[<>]/.test(text) ? '' : text;
}

/**
 * Conserva solo los mensajes de validación. Quita el valor enviado y las marcas.
 * @param {unknown} details
 * @param {number} [depth]
 */
function publicDetails(details, depth = 0) {
	if (!details || typeof details !== 'object' || depth > 6) return undefined;
	const source = /** @type {Record<string, unknown>} */ (details);
	const errors = Array.isArray(source.errors)
		? source.errors.map(publicText).filter(Boolean)
		: [];
	/** @type {Record<string, unknown>} */
	const properties = {};
	if (source.properties && typeof source.properties === 'object') {
		for (const [key, value] of Object.entries(source.properties)) {
			if (!/^[\w.-]{1,40}$/.test(key)) continue;
			const child = publicDetails(value, depth + 1);
			if (child) properties[key] = child;
		}
	}
	if (errors.length === 0 && Object.keys(properties).length === 0) return undefined;
	return {
		errors,
		...(Object.keys(properties).length > 0 ? { properties } : {})
	};
}

/**
 * @param {string} code
 * @param {string} message
 * @param {unknown} [details]
 */
export function errorBody(code, message, details) {
	const clean = publicDetails(details);
	return {
		error: {
			code,
			message: publicText(message) || 'Datos inválidos.',
			...(clean ? { details: clean } : {})
		}
	};
}

/**
 * Controlador stub que responde 501 hasta que el módulo se implemente.
 * @param {string} operation
 */
export function notImplemented(operation) {
	return (_req, res) => {
		res
			.status(501)
			.json(errorBody(ERROR_CODES.NOT_IMPLEMENTED, `${operation}: aún no implementado.`));
	};
}
