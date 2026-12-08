import cors from 'cors';
import express from 'express';
import { API_PREFIX, ERROR_CODES } from '@satet/shared';
import { env } from './config/env.js';
import { HttpError } from './lib/http.js';
import { untrustedProblem } from './lib/untrusted.js';
import { errorHandler } from './middleware/error-handler.js';
import { notFound } from './middleware/not-found.js';
import { securityHeaders } from './middleware/security-headers.js';
import { healthRouter } from './modules/health/health.routes.js';
import { apiRouter } from './routes.js';

export function createApp() {
	const app = express();

	app.disable('x-powered-by');
	app.set('etag', false);
	app.set('query parser', 'simple');
	app.use(securityHeaders);
	app.use(cors({ origin: env.WEB_ORIGIN, credentials: true }));
	const authJson = express.json({ limit: '8kb' });
	const bodyJson = express.json({ limit: '6mb' });
	app.use((req, res, next) => {
		const parser = req.path.startsWith(`${API_PREFIX}/auth`) ? authJson : bodyJson;
		parser(req, res, (err) => {
			if (err) return next(err);
			const problem =
				untrustedProblem(req.body) ||
				untrustedProblem(req.query) ||
				(req.path.includes('\0') ? 'carácter nulo' : null);
			if (problem) {
				next(new HttpError(400, ERROR_CODES.VALIDATION_ERROR, 'Datos inválidos.'));
				return;
			}
			next();
		});
	});

	app.use('/api/health', healthRouter);
	app.use(API_PREFIX, apiRouter);

	app.use(notFound);
	app.use(errorHandler);

	return app;
}
