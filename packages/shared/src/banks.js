/**
 * Participantes del sistema de cámara de compensación (código de 4 dígitos).
 * Fuentes contrastadas: listado BCV / SUDEBAN recogido en octubre y noviembre de 2026.
 * No es el censo completo de toda entidad supervisada; es la lista usable en
 * transferencias y pago móvil.
 */
export const VENEZUELAN_BANKS = Object.freeze([
	{ code: '0001', shortName: 'Banco Central de Venezuela', kind: 'Central' },
	{ code: '0102', shortName: 'Banco de Venezuela', kind: 'Universal' },
	{ code: '0104', shortName: 'Venezolano de Crédito', kind: 'Universal' },
	{ code: '0105', shortName: 'Mercantil', kind: 'Universal' },
	{ code: '0108', shortName: 'BBVA Provincial', kind: 'Universal' },
	{ code: '0114', shortName: 'Bancaribe', kind: 'Universal' },
	{ code: '0115', shortName: 'Banco Exterior', kind: 'Universal' },
	{ code: '0128', shortName: 'Banco Caroní', kind: 'Universal' },
	{ code: '0134', shortName: 'Banesco', kind: 'Universal' },
	{ code: '0137', shortName: 'Banco Sofitasa', kind: 'Universal' },
	{ code: '0138', shortName: 'Banco Plaza', kind: 'Universal' },
	{ code: '0145', shortName: 'Bancoex', kind: 'Público' },
	{ code: '0146', shortName: 'Bangente', kind: 'Microfinanzas' },
	{ code: '0151', shortName: 'BFC Banco Fondo Común', kind: 'Universal' },
	{ code: '0156', shortName: '100% Banco', kind: 'Universal' },
	{ code: '0157', shortName: 'DelSur', kind: 'Universal' },
	{ code: '0163', shortName: 'Banco del Tesoro', kind: 'Universal' },
	{ code: '0166', shortName: 'Banco Agrícola de Venezuela', kind: 'Universal' },
	{ code: '0168', shortName: 'Bancrecer', kind: 'Microfinanzas' },
	{ code: '0169', shortName: 'R4', kind: 'Microfinanzas' },
	{ code: '0171', shortName: 'Banco Activo', kind: 'Universal' },
	{ code: '0172', shortName: 'Bancamiga', kind: 'Universal' },
	{ code: '0173', shortName: 'Banco Internacional de Desarrollo', kind: 'Universal' },
	{ code: '0174', shortName: 'Banplus', kind: 'Universal' },
	{ code: '0175', shortName: 'Banco Digital de los Trabajadores', kind: 'Universal' },
	{ code: '0177', shortName: 'BANFANB', kind: 'Universal' },
	{ code: '0178', shortName: 'N58 Banco Digital', kind: 'Microfinanzas' },
	{ code: '0191', shortName: 'BNC', kind: 'Universal' },
	{ code: '0601', shortName: 'Instituto Municipal de Crédito Popular', kind: 'Municipal' }
]);

/** Operaciones del verificador. Las que mueven dinero no se usan para conciliar. */
export const BANK_OPERATIONS = Object.freeze({
	MOVEMENTS: 'MOVEMENTS',
	BALANCE: 'BALANCE',
	MOBILE_BATCH: 'MOBILE_BATCH',
	RECONCILE: 'RECONCILE',
	RECONCILE_BATCH: 'RECONCILE_BATCH',
	PAYMENT_NOTICE: 'PAYMENT_NOTICE',
	C2P_KEY: 'C2P_KEY',
	C2P_PROCESS: 'C2P_PROCESS',
	C2P_ANNUL: 'C2P_ANNUL'
});

/**
 * @param {string | null | undefined} code
 */
export function bankByCode(code) {
	return VENEZUELAN_BANKS.find((bank) => bank.code === code) ?? null;
}

/**
 * @param {string | null | undefined} code
 */
export function bankLabel(code) {
	const bank = bankByCode(code);
	return bank ? `${bank.code} ${bank.shortName}` : '';
}
