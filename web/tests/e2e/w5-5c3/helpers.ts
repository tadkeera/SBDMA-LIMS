// Station 5C-3 helpers (DEC-98). Login and persona contexts come from the 4C-2 helpers (same demo accounts).
import path from 'node:path';
export { personaContext, anonymousContext, login, ACCOUNTS, type Persona } from '../w4-4c2/helpers';
export const evidenceDir = path.resolve(__dirname, '../../../../tests/evidence/w5-5c3');

// The screens checked by the 5C-3 role matrix. Roles mirror lib/w1/pages.ts (the page gate).
// PG-DOC-CONTROL and PG-DOC-REVIEW are included to prove the training coordinator is still refused there.
export const SCREENS_5C3 = [
  { id: 'PG-ADM-DEPTS', route: '/adm/depts', roles: ['SUPER_ADMIN', 'QA_OFFICER', 'DEPT_MANAGER', 'AUDITOR'] },
  { id: 'PG-ADM-SITES', route: '/adm/sites', roles: ['SUPER_ADMIN', 'QA_OFFICER', 'DEPT_MANAGER', 'AUDITOR'] },
  { id: 'PG-ADM-IMPORT', route: '/adm/import', roles: ['SUPER_ADMIN', 'QA_OFFICER', 'AUDITOR'] },
  { id: 'PG-DOC-TRAINING', route: '/doc/training', roles: ['SUPER_ADMIN', 'QA_OFFICER', 'TRAINING_COORDINATOR', 'AUDITOR'] },
  { id: 'PG-DOC-CONTROL', route: '/doc/control', roles: ['SUPER_ADMIN', 'QA_OFFICER', 'TECH_REVIEWER', 'AUDITOR'] },
  { id: 'PG-DOC-REVIEW', route: '/doc/review', roles: ['SUPER_ADMIN', 'QA_OFFICER', 'TECH_REVIEWER', 'AUDITOR'] },
];
export const DENIED_RE = /You do not have permission to view this page|لا تملك صلاحية عرض هذه الصفحة/;
export const MODULE_ERROR_RE = /Could not load|تعذر تحميل|Application error|Internal Server Error/;
// Test fixture: an active account (test.reception, RECEPTION_OFFICER) used only as the SOP assignee. It is not a credential.
export const SOP_FIXTURE_USER_ID = 'ce5a9fed-c3a0-488c-8aad-f5bed9c1fb28';
