import { VENEZUELAN_BANKS, bankLabel } from '@satet/shared';
import { apiFetch } from './api.js';
import { sessionHeaders } from './session.js';

const MEDIA_TYPES = {
	'image/jpeg': 'image/jpeg',
	'image/jpg': 'image/jpeg',
	'image/png': 'image/png',
	'application/pdf': 'application/pdf'
};

/** @param {FormData} data @param {string} name */
export function text(data, name) {
	return String(data.get(name) ?? '').trim();
}

/**
 * Banco desde el que salió la transferencia. El código es el del select;
 * la etiqueta es la que se guarda (empieza por los 4 dígitos).
 * @param {FormData} data
 */
export function originBankFrom(data) {
	const code = text(data, 'originBankCode');
	const label = bankLabel(code);
	return label ? { code, label } : null;
}

/** @param {typeof fetch} fetch @param {import('@sveltejs/kit').Cookies} cookies */
export async function loadOriginBanks(fetch, cookies) {
	try {
		const response = await apiFetch(fetch, '/banks', { headers: sessionHeaders(cookies) });
		if (!response.ok) return VENEZUELAN_BANKS.map((bank) => ({ ...bank, isActive: true }));
		const body = await response.json();
		return body.banks?.length ? body.banks : VENEZUELAN_BANKS.map((bank) => ({ ...bank, isActive: true }));
	} catch {
		return VENEZUELAN_BANKS.map((bank) => ({ ...bank, isActive: true }));
	}
}

/**
 * Lee el comprobante del formulario. `error` es un mensaje para el usuario.
 * @param {FormData} data
 */
export async function readVoucherField(data) {
	const file = data.get('voucher');
	if (!(file instanceof File) || file.size === 0) {
		return { error: 'Adjunta el comprobante de pago (JPEG, PNG o PDF).' };
	}
	if (file.size > 2_000_000) {
		return { error: 'El comprobante debe ser una imagen o un PDF de hasta 2 MB.' };
	}
	const mediaType = MEDIA_TYPES[file.type];
	if (!mediaType) {
		return { error: 'El comprobante debe ser JPEG, PNG o PDF.' };
	}
	const content = Buffer.from(await file.arrayBuffer());
	const fileName = (file.name || 'comprobante').replace(/[/\\]/g, '').slice(0, 120);
	return {
		voucher: {
			fileName: fileName || 'comprobante',
			mediaType,
			contentBase64: content.toString('base64')
		}
	};
}
