import { Router } from 'express';
import { PERMISSIONS } from '@satet/shared';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import * as controller from './security-audit.controller.js';

export const securityAuditRouter = Router();

securityAuditRouter.use(authenticate, authorize(PERMISSIONS.AUDITORIA_SEGURIDAD));
securityAuditRouter.get('/overview', controller.overview);
securityAuditRouter.get('/events', controller.listEvents);
