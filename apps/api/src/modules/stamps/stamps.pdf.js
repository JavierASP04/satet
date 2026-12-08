import { STAMP_VALIDITY_DAYS } from '@satet/shared';
import QRCode from 'qrcode';
import { renderPlanilla } from '../../lib/planilla.js';

const STATUS_LABELS = {
	SOLICITADO: 'Solicitado',
	ACTIVO: 'Válido',
	CONSUMIDO: 'Consumido',
	ANULADO: 'Anulado',
	RECHAZADO: 'Rechazado'
};

/** @param {string} payload */
export function createStampQrPng(payload) {
	return QRCode.toBuffer(payload, {
		type: 'png',
		errorCorrectionLevel: 'M',
		margin: 1,
		width: 280
	});
}

/**
 * La vigencia corre 15 días desde el instante de emisión.
 * @param {string} issuedAt
 * @param {Date} [now]
 */
export function stampValidity(issuedAt, now = new Date()) {
	const issued = new Date(issuedAt);
	const expires = new Date(issued.getTime() + STAMP_VALIDITY_DAYS * 24 * 60 * 60 * 1000);
	const remainingMs = expires.getTime() - now.getTime();
	return {
		expiresAt: expires.toISOString(),
		daysRemaining: remainingMs <= 0 ? 0 : Math.ceil(remainingMs / (24 * 60 * 60 * 1000)),
		validityDays: STAMP_VALIDITY_DAYS,
		expiresLabel: expiryLabel(issuedAt),
		expired: remainingMs <= 0
	};
}

/** @param {string} issuedAt */
function expiryLabel(issuedAt) {
	const expires = new Date(new Date(issuedAt).getTime() + STAMP_VALIDITY_DAYS * 24 * 60 * 60 * 1000);
	return new Intl.DateTimeFormat('es-VE', {
		dateStyle: 'long',
		timeZone: 'America/Caracas'
	}).format(expires);
}

/** @param {string} issuedAt */
function issuedLabel(issuedAt) {
	return new Intl.DateTimeFormat('es-VE', {
		dateStyle: 'long',
		timeZone: 'America/Caracas'
	}).format(new Date(issuedAt));
}

/**
 * Texto que lee un teléfono. No es una dirección web.
 * @param {Parameters<typeof renderStampPdf>[0]} stamp
 */
export function stampQrText(stamp) {
	const validity = stampValidity(stamp.issuedAt);
	const expired = stamp.status === 'ACTIVO' && validity.expired;
	const status = expired ? 'Vencido' : (STATUS_LABELS[stamp.status] ?? stamp.status);
	const days = expired || stamp.status === 'CONSUMIDO' ? 0 : validity.daysRemaining;
	return [
		'Timbre fiscal',
		'Gobernación del Estado Trujillo',
		`Serial: ${stamp.uuid}`,
		`Contribuyente: ${stamp.taxpayer || '—'}`,
		`Documento: ${stamp.rif || '—'}`,
		`Trámite: ${stamp.concept || stamp.feeCode || '—'}`,
		`Emitido: ${issuedLabel(stamp.issuedAt)}`,
		`Caduca: ${validity.expiresLabel}`,
		`Días restantes: ${days}`,
		`Estado: ${status}`,
		`Monto: ${stamp.amountEur} EUR`,
		`Bolívares: ${stamp.amountVed} VES`
	].join('\n');
}

/**
 * @param {{
 *   uuid: string,
 *   rif: string,
 *   taxpayer: string,
 *   amountEur: string,
 *   bcvRate: string,
 *   amountVed: string,
 *   issuedAt: string,
 *   status: string,
 *   concept?: string,
 *   feeCode?: string,
 *   qrPayload?: string
 * }} stamp
 * @param {string} [qrText]
 */
export async function renderStampPdf(stamp) {
	const png = await createStampQrPng(stampQrText(stamp));
	const validity = stampValidity(stamp.issuedAt);
	return renderPlanilla({
		title: 'Planilla de timbre fiscal',
		intro: 'Documento del timbre aprobado. El código QR muestra los datos del timbre en texto.',
		facts: [
			['Contribuyente', stamp.taxpayer || '—'],
			['RIF', stamp.rif || '—'],
			['Concepto', stamp.concept || stamp.feeCode || '—'],
			['Serial', stamp.uuid],
			['Euros', `${stamp.amountEur} EUR`],
			['Tasa BCV', `${stamp.bcvRate} VES por euro`],
			['Emitido', issuedLabel(stamp.issuedAt)],
			['Caducidad', validity.expiresLabel],
			['Vigencia', `${STAMP_VALIDITY_DAYS} días`],
			['Estado', stamp.status === 'ACTIVO' && validity.expired ? 'Vencido' : (STATUS_LABELS[stamp.status] ?? stamp.status)]
		],
		image: {
			png,
			caption: 'Al escanearlo, el teléfono muestra el serial, las fechas, el trámite, el estado y los datos del solicitante. No abre una página.'
		},
		totalLabel: 'Bolívares',
		total: `${stamp.amountVed} VES`
	});
}
