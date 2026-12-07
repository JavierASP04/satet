import { renderPlanilla } from '../../lib/planilla.js';

const PERIOD_TITLE = {
	hour: 'Por hora',
	day: 'Por día',
	week: 'Por semana',
	fortnight: 'Por quincena',
	month: 'Por mes',
	year: 'Por año'
};

/**
 * Informe de gestión con las mismas cifras del resumen.
 * La meta proyectada no está en la especificación: el texto lo dice y no imprime una cifra.
 * @param {{
 *   currency: string,
 *   grain?: string | null,
 *   totalVed: string,
 *   byBranch: { label: string, totalVed: string }[],
 *   buckets?: { label: string, totalVed: string, byBranch: { label: string, totalVed: string }[] }[],
 *   months: { month: string, totalVed: string, byBranch: { label: string, totalVed: string }[] }[]
 * }} summary
 */
export function renderManagementPdf(summary) {
	const money = (value) => ved(value, summary.currency);
	const periods = summary.buckets?.length
		? summary.buckets
		: (summary.months ?? []).map((month) => ({
				label: month.month,
				totalVed: month.totalVed,
				byBranch: month.byBranch
			}));
	const periodTitle = PERIOD_TITLE[summary.grain] ?? 'Por mes';
	return renderPlanilla({
		title: 'Informe de gestión',
		intro:
			'Recaudación de los pagos verificados, en bolívares. La especificación no define la meta proyectada. Este informe no la compara.',
		facts: [],
		tables: [
			{
				title: 'Por ramo',
				widths: [1.6, 1],
				align: ['left', 'right'],
				head: ['Ramo', 'Recaudado'],
				rows: summary.byBranch.map((branch) => [branch.label, money(branch.totalVed)])
			},
			{
				title: periodTitle,
				widths: [1.4, 1, 1, 1, 1.15],
				align: ['left', 'right', 'right', 'right', 'right'],
				head: ['Período', ...summary.byBranch.map((branch) => branch.label), 'Total'],
				rows: periods.map((period) => [
					period.label,
					...period.byBranch.map((branch) => money(branch.totalVed)),
					money(period.totalVed)
				]),
				empty: 'Sin pagos verificados.'
			}
		],
		totalLabel: 'Total acumulado',
		total: money(summary.totalVed)
	});
}

/**
 * Reporte solo de timbres fiscales, cortado por el período pedido.
 * @param {{
 *   periodLabel: string,
 *   stampsSold: number,
 *   usersServed: number,
 *   amountCollectedVed: string,
 *   buckets: { label: string, stamps: number, users: number, totalVed: string }[]
 * }} report
 */
export function renderStampPdf(report) {
	return renderPlanilla({
		title: 'Timbres fiscales',
		intro:
			'Reporte único de timbres. No incluye minería ni el uno por mil. El recaudado suma los timbres activos y consumidos.',
		facts: [
			['Timbres emitidos', String(report.stampsSold)],
			['Contribuyentes', String(report.usersServed)]
		],
		tables: [
			{
				title: report.periodLabel,
				widths: [1.5, 1, 1.2, 1.2],
				align: ['left', 'right', 'right', 'right'],
				head: ['Período', 'Timbres', 'Contribuyentes', 'Recaudado'],
				rows: report.buckets.map((bucket) => [
					bucket.label,
					String(bucket.stamps),
					String(bucket.users),
					ved(bucket.totalVed, 'VES')
				]),
				empty: 'Sin timbres en ese corte.'
			}
		],
		totalLabel: 'Total recaudado',
		total: ved(report.amountCollectedVed, 'VES')
	});
}

/** @param {string} value @param {string} currency */
function ved(value, currency) {
	const amount = Number(value);
	if (!Number.isFinite(amount)) return `${value} ${currency}`;
	const sign = amount < 0 ? '-' : '';
	const [whole, fraction] = Math.abs(amount).toFixed(2).split('.');
	return `${sign}${whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${fraction} ${currency}`;
}
