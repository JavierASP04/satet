import { ROLES } from '@satet/shared';
import { z } from 'zod';
import { passwordSchema } from '../auth/auth.schema.js';

export const createStaffSchema = z.object({
	email: z.string().trim().toLowerCase().max(255).email('Correo inválido.'),
	password: passwordSchema,
	role: z.enum([ROLES.ANALISTA_RECAUDACION, ROLES.FISCALIZACION])
});
