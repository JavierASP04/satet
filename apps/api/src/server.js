import { createApp } from './app.js';
import { env } from './config/env.js';
import { ensureOriginBankColumns, ensureSchema } from './db/ensure-schema.js';
import { closePool, getPool } from './db/pool.js';
import { startBcvRateScheduler } from './modules/bcv-rate/bcv-rate.job.js';

async function main() {
	if (env.NODE_ENV !== 'test') {
		try {
			await ensureOriginBankColumns(getPool());
		} catch (err) {
			console.error('[api] No se pudo asegurar el banco de origen:', err);
		}
	}

	if (env.NODE_ENV === 'production') {
		try {
			const result = await ensureSchema(getPool());
			console.log(
				result.schema === 'applied'
					? '[api] Esquema aplicado: la base no tenía la tabla users.'
					: '[api] La tabla users ya existe. Se aseguran las columnas de banco de origen.'
			);
			console.log(
				result.admin === 'created'
					? '[api] Administrador admin@satet.local creado.'
					: '[api] El administrador admin@satet.local ya existía. No se cambia su clave.'
			);
		} catch (err) {
			console.error('[api] No se pudo aplicar el esquema:', err);
			await closePool();
			process.exit(1);
		}
	}

	const app = createApp();
	const stopBcvScheduler = env.NODE_ENV === 'test' ? () => {} : startBcvRateScheduler();

	const server = app.listen(env.API_PORT, '0.0.0.0', () => {
		console.log(`[api] SATET API escuchando en el puerto ${env.API_PORT}`);
	});

	function shutdown(signal) {
		console.log(`[api] ${signal} recibido, cerrando...`);
		stopBcvScheduler();
		server.close(async () => {
			await closePool();
			process.exit(0);
		});
	}

	process.on('SIGINT', () => shutdown('SIGINT'));
	process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main();
