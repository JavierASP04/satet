export const STAMP_STATUS_LABELS = {
	SOLICITADO: 'Pendiente de aprobación',
	ACTIVO: 'Activo',
	CONSUMIDO: 'Consumido',
	ANULADO: 'Anulado',
	RECHAZADO: 'Rechazado'
};

/** @param {string} status */
export function stampStatusLabel(status) {
	return STAMP_STATUS_LABELS[status] ?? status;
}
