// Station 5C-1 helpers (DEC-96). Login and persona contexts come from the 4C-2 helpers (same demo accounts).
import path from 'node:path';
export { personaContext, anonymousContext, login, ACCOUNTS, type Persona } from '../w4-4c2/helpers';
export const evidenceDir = path.resolve(__dirname, '../../../../tests/evidence/w5-5c1');

// The 12 M15 screens of Station 5C-1. Roles mirror lib/w1/pages.ts (the page gate), narrowed in 5C-1 to the roles the 5B API accepts (DEC-96 deviation D-5C1-1).
export const M15_SCREENS = [
  { id: 'PG-RPT-AUDIT', route: '/rpt/audit', roles: ['AUDITOR', 'SUPER_ADMIN'] },
  { id: 'PG-ADM-USERS', route: '/adm/users', roles: ['SUPER_ADMIN'] },
  { id: 'PG-ADM-ROLES', route: '/adm/roles', roles: ['SUPER_ADMIN'] },
  { id: 'PG-ADM-PERM', route: '/adm/perm', roles: ['SUPER_ADMIN', 'AUDITOR', 'QA_OFFICER'] },
  { id: 'PG-ADM-ROLEMATRIX', route: '/adm/rolematrix', roles: ['SUPER_ADMIN'] },
  { id: 'PG-ADM-AUDIT', route: '/adm/audit', roles: ['SUPER_ADMIN', 'AUDITOR'] },
  { id: 'PG-ADM-LOGINS', route: '/adm/logins', roles: ['SUPER_ADMIN', 'AUDITOR'] },
  { id: 'PG-ADM-BACKUP', route: '/adm/backup', roles: ['SUPER_ADMIN'] },
  { id: 'PG-ADM-MONITOR', route: '/adm/monitor', roles: ['SUPER_ADMIN'] },
  { id: 'PG-ADM-FLAGS', route: '/adm/flags', roles: ['SUPER_ADMIN'] },
  { id: 'PG-ADM-SETTINGS', route: '/adm/settings', roles: ['SUPER_ADMIN', 'AUDITOR'] },
  { id: 'PG-SEC-SETTINGS', route: '/sec/settings', roles: ['SUPER_ADMIN', 'AUDITOR'] },
];
export const DENIED_RE = /You do not have permission to view this page|لا تملك صلاحية عرض هذه الصفحة/;
export const MODULE_ERROR_RE = /Could not load the data|تعذر تحميل البيانات|Application error|Internal Server Error/;
