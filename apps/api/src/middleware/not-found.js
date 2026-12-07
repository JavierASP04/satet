import { ERROR_CODES } from '@satet/shared';
import { getPool } from '../db/pool.js';
import { errorBody } from '../lib/http.js';
import { noteSecurityStatus } from '../lib/security-audit.js';
import { safeRouteLabel } from '../lib/untrusted.js';

export function notFound(req, res) {
	void noteSecurityStatus(getPool(), req, 404);
	const label = safeRouteLabel(req.method, req.path);
	res
		.status(404)
		.json(errorBody(ERROR_CODES.NOT_FOUND, label ? `Ruta no encontrada: ${label}` : 'Ruta no encontrada.'));
}
