import { DOC_TYPES, ROLES } from '@satet/shared';

export const NATURAL_DOCUMENTS = Object.freeze([
	{ value: DOC_TYPES.CEDULA, label: 'Cédula' },
	{ value: DOC_TYPES.PASAPORTE, label: 'Pasaporte' },
	{ value: DOC_TYPES.RIF_NATURAL, label: 'RIF' }
]);

/** @param {string | null | undefined} docType */
export function naturalDocKind(docType) {
	if (docType === DOC_TYPES.CEDULA) return 'cedula';
	if (docType === DOC_TYPES.PASAPORTE) return 'pasaporte';
	if (docType === DOC_TYPES.RIF_NATURAL || docType === DOC_TYPES.RIF_JURIDICO) return 'rif';
	return '';
}

/** @param {string | null | undefined} docType */
export function displayedNaturalDoc(docType) {
	if (docType === DOC_TYPES.RIF_JURIDICO) return DOC_TYPES.RIF_NATURAL;
	return docType || '';
}

/** @param {FormData} data @param {string} name */
function read(data, name) {
	return String(data.get(name) ?? '').trim();
}

/** @param {FormData} data */
export function readNaturalValues(data) {
	return {
		accountKind: ROLES.PERSONA_NATURAL,
		docType: displayedNaturalDoc(read(data, 'docType')),
		documentNumber: read(data, 'documentNumber'),
		rifNumber: read(data, 'rifNumber'),
		givenNames: read(data, 'givenNames'),
		surnames: read(data, 'surnames'),
		birthDate: read(data, 'birthDate'),
		fiscalAddress: read(data, 'fiscalAddress'),
		phoneNumber: read(data, 'phoneNumber')
	};
}

/** @param {ReturnType<typeof readNaturalValues>} values */
export function naturalProfileBody(values) {
	const body = {
		docType: values.docType,
		givenNames: values.givenNames,
		surnames: values.surnames,
		phoneNumber: values.phoneNumber
	};
	if (naturalDocKind(values.docType) === 'rif') {
		return { ...body, rifNumber: values.rifNumber, fiscalAddress: values.fiscalAddress };
	}
	return { ...body, documentNumber: values.documentNumber, birthDate: values.birthDate };
}
