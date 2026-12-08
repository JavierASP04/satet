import { proxyDownload } from '#lib/server/download.js';

export const GET = ({ fetch, cookies, url }) =>
	proxyDownload(
		fetch,
		cookies,
		`/reports/export/stamps/excel${url.search}`,
		'timbres.xlsx',
		'No se pudo descargar el reporte de timbres.'
	);
