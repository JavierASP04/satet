import { PERMISSIONS } from '@satet/shared';
import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './banks.controller.js';

export const banksRouter = Router();

banksRouter.use(authenticate);
banksRouter.get('/', controller.list);
banksRouter.get(
	'/operations',
	authorize(PERMISSIONS.BANCOS_GESTIONAR),
	controller.listOperations
);
banksRouter.patch(
	'/operations/:id',
	authorize(PERMISSIONS.BANCOS_GESTIONAR),
	validate(controller.operationParamsSchema, 'params'),
	validate(controller.updateOperationSchema),
	controller.updateOperation
);
banksRouter.post(
	'/verify',
	authorize(PERMISSIONS.PAGOS_CONCILIAR),
	validate(controller.verifySchema),
	controller.verifyPayment
);
banksRouter.patch(
	'/:code',
	authorize(PERMISSIONS.BANCOS_GESTIONAR),
	validate(controller.codeParamsSchema, 'params'),
	validate(controller.updateBankSchema),
	controller.updateBank
);
