import { ERROR_CODES } from '@satet/shared';
import { getPool } from '../db/pool.js';
import { conflictFromDb } from '../lib/db-errors.js';
import { errorBody, HttpError } from '../lib/http.js';
import { noteSecurityStatus } from '../lib/security-audit.js';

export function errorHandler(err, req, res, _next) {
	if (err?.type === 'entity.too.large' || err?.status === 413) {
		res
			.status(413)
			.json(errorBody(ERROR_CODES.VALIDATION_ERROR, 'La solicitud es demasiado grande.'));
		return;
	}

	const httpError = err instanceof HttpError ? err : conflictFromDb(err);
	if (httpError) {
		if (httpError.status === 403 || httpError.status === 404) {
			void noteSecurityStatus(getPool(), req, httpError.status);
		}
		res
			.status(httpError.status)
			.json(errorBody(httpError.code, httpError.message, httpError.details));
		return;
	}

	console.error('[api] Error no controlado:', err);
	res.status(500).json(errorBody(ERROR_CODES.INTERNAL_ERROR, 'Error interno del servidor.'));
}
