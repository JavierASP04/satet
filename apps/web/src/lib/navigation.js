import { hasPermission, PERMISSIONS, ROLES } from '@satet/shared';

const P = PERMISSIONS;

export const NAVIGATION = [
	{
		module: '07',
		label: 'Inicio',
		items: [{ label: 'Inicio', href: '/panel', home: true }]
	},
	{
		module: '01',
		label: 'Contribuyentes',
		items: [
			{ label: 'Mi perfil', href: '/perfil', permission: P.PERFIL_GESTIONAR },
			{
				label: 'Solicitudes pendientes',
				href: '/contribuyentes/pendientes',
				permission: P.CONTRIBUYENTES_APROBAR
			},
			{
				label: 'Funcionarios',
				href: '/usuarios/verificadores',
				permission: P.USUARIOS_CREAR
			}
		]
	},
	{
		module: '02',
		label: 'Impuesto minero',
		items: [
			{
				label: 'Mis declaraciones',
				href: '/mineria',
				permission: P.DECLARACIONES_CREAR,
				excludeRoles: [ROLES.ADMIN_SISTEMA]
			},
			{
				label: 'Nueva declaración',
				href: '/mineria/nueva',
				permission: P.DECLARACIONES_CREAR,
				excludeRoles: [ROLES.ADMIN_SISTEMA]
			},
			{
				label: 'Regalías',
				href: '/mineria/regalias',
				permission: P.DECLARACIONES_CREAR,
				excludeRoles: [ROLES.ADMIN_SISTEMA]
			},
			{
				label: 'Alícuotas',
				href: '/mineria/alicuotas',
				permission: P.ALICUOTAS_GESTIONAR
			},
			{
				label: 'Extemporáneas',
				href: '/mineria/extemporaneas',
				permission: P.DECLARACIONES_SUPERVISAR
			},
			{
				label: 'Por aprobar',
				href: '/mineria/por-aprobar',
				permission: P.DECLARACIONES_RESOLVER
			}
		]
	},
	{
		module: '03',
		label: 'Impuesto 1 x 1000',
		items: [
			{
				label: 'Retenciones',
				href: '/uno-por-mil',
				permissions: [P.DECLARACIONES_CREAR, P.DECLARACIONES_SUPERVISAR, P.DECLARACIONES_RESOLVER]
			},
			{
				label: 'Cargar órdenes',
				href: '/uno-por-mil/cargar',
				permission: P.DECLARACIONES_CREAR,
				excludeRoles: [ROLES.ADMIN_SISTEMA]
			}
		]
	},
	{
		module: '04',
		label: 'Timbres fiscales',
		items: [
			{
				label: 'Mis timbres',
				href: '/timbres',
				permission: P.TIMBRES_COMPRAR,
				excludeRoles: [ROLES.ADMIN_SISTEMA]
			},
			{
				label: 'Comprar timbre',
				href: '/timbres/comprar',
				permission: P.TIMBRES_COMPRAR,
				excludeRoles: [ROLES.ADMIN_SISTEMA]
			},
			{
				label: 'Solicitudes',
				href: '/timbres/solicitudes',
				permission: P.TIMBRES_RESOLVER
			}
		]
	},
	{
		module: '05',
		label: 'Pagos',
		items: [
			{
				label: 'Mis pagos',
				href: '/pagos/mios',
				permission: P.PAGOS_REGISTRAR,
				excludeRoles: [ROLES.ADMIN_SISTEMA]
			},
			{
				label: 'Registrar pago',
				href: '/pagos/registrar',
				permission: P.PAGOS_REGISTRAR,
				excludeRoles: [ROLES.ADMIN_SISTEMA]
			},
			{ label: 'Conciliación', href: '/pagos/conciliacion', permission: P.PAGOS_CONCILIAR }
		]
	},
	{
		module: '07',
		label: 'Gestión',
		items: [
			{ label: 'Dashboard POA', href: '/reportes', permission: P.DASHBOARD_POA },
			{
				label: 'Bancos',
				href: '/bancos',
				permissions: [P.BANCOS_GESTIONAR, P.CUENTAS_GESTIONAR]
			},
			{ label: 'Auditoría', href: '/auditoria', permission: P.AUDITORIA_CONSULTAR },
			{
				label: 'Seguridad',
				href: '/auditoria/seguridad',
				permission: P.AUDITORIA_SEGURIDAD
			}
		]
	}
];

/** @param {{ permission?: string, permissions?: string[], excludeRoles?: string[] }} item @param {string} role */
function itemVisible(item, role) {
	if (item.excludeRoles?.includes(role)) return false;
	if (item.permissions?.length) return item.permissions.some((permission) => hasPermission(role, permission));
	return !item.permission || hasPermission(role, item.permission);
}

/** Página principal según el rol. Quien ve el dashboard entra por ahí. */
export function homeFor(role) {
	return hasPermission(role, P.DASHBOARD_POA) ? '/reportes' : '/panel';
}

/** @param {string} role */
export function visibleNavigation(role) {
	const home = homeFor(role);
	return NAVIGATION.map((group) => ({
		...group,
		items: group.items
			.filter((item) => itemVisible(item, role))
			.map((item) => (item.home ? { ...item, href: home, label: home === '/reportes' ? 'Dashboard' : 'Inicio' } : item))
	})).filter((group) => group.items.length > 0);
}
