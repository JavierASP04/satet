import { Router } from 'express';
import { rateLimit } from '../../middleware/rate-limit.js';
import { validate } from '../../middleware/validate.js';
import { requestMeta } from '../../lib/request-meta.js';
import { loginSchema, registerSchema } from './auth.schema.js';
import * as controller from './auth.controller.js';

const FIFTEEN_MINUTES = 15 * 60 * 1000;
const ONE_HOUR = 60 * 60 * 1000;

const registerLimit = rateLimit({
	windowMs: ONE_HOUR,
	max: 5,
	key: (req) => `register|${requestMeta(req).ipAddress}`
});

function loginEmail(req) {
	return typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
}

const loginAccountLimit = rateLimit({
	windowMs: FIFTEEN_MINUTES,
	max: 5,
	key: (req) => `login-account|${requestMeta(req).ipAddress}|${loginEmail(req)}`
});

const loginAddressLimit = rateLimit({
	windowMs: FIFTEEN_MINUTES,
	max: 15,
	key: (req) => `login-address|${requestMeta(req).ipAddress}`
});

export const authRouter = Router();

authRouter.post('/register', registerLimit, validate(registerSchema), controller.register);
authRouter.post(
	'/login',
	loginAddressLimit,
	loginAccountLimit,
	validate(loginSchema),
	controller.login
);
authRouter.post('/logout', controller.logout);
