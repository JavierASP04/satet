import { proxyDownload } from '#lib/server/download.js';

export const GET = ({ fetch, cookies, url }) =>
	proxyDownload(
		fetch,
		cookies,
		`/reports/export/stamps/pdf${url.search}`,
		'timbres.pdf',
		'No se pudo descargar el reporte de timbres.',
		{ inline: true }
	);
