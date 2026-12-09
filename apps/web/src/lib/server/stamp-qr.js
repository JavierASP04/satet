import QRCode from 'qrcode';

/**
 * PNG del QR. El texto es la consulta pública del timbre.
 * @param {unknown} payload
 */
export async function stampQrDataUrl(payload) {
	if (typeof payload !== 'string' || !payload) return null;
	try {
		return await QRCode.toDataURL(payload, {
			errorCorrectionLevel: 'M',
			margin: 1,
			width: 280
		});
	} catch {
		return null;
	}
}
