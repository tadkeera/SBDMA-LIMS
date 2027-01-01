// Station 5C-2 helpers (DEC-97). Login and persona contexts come from the 4C-2 helpers (same demo accounts).
import path from 'node:path';
export { personaContext, anonymousContext, login, ACCOUNTS, type Persona } from '../w4-4c2/helpers';
export const evidenceDir = path.resolve(__dirname, '../../../../tests/evidence/w5-5c2');

// The six M22 and M23 screens of Station 5C-2. Roles mirror lib/w1/pages.ts (the page gate), and each list is the
// set of roles that the 0045 role checks accept for the screen's read path (DEC-97, D-5C2-1..3).
export const SCREENS_5C2 = [
  { id: 'PG-DOC-CONTROL', route: '/doc/control', roles: ['SUPER_ADMIN', 'QA_OFFICER', 'TECH_REVIEWER', 'AUDITOR'] },
  { id: 'PG-DOC-LIBRARY', route: '/doc/library', roles: ['SUPER_ADMIN', 'QA_OFFICER', 'TECH_REVIEWER', 'AUDITOR'] },
  { id: 'PG-DOC-REVIEW', route: '/doc/review', roles: ['SUPER_ADMIN', 'QA_OFFICER', 'TECH_REVIEWER', 'AUDITOR'] },
  { id: 'PG-DOC-TRAINING', route: '/doc/training', roles: ['SUPER_ADMIN', 'QA_OFFICER', 'AUDITOR'] },
  { id: 'PG-ADM-WORKFLOW', route: '/adm/workflow', roles: ['SUPER_ADMIN', 'QA_OFFICER', 'AUDITOR'] },
  { id: 'PG-NOTIF-INBOX', route: '/notif/inbox', roles: ['SUPER_ADMIN', 'QA_OFFICER', 'TECH_REVIEWER', 'TRAINING_COORDINATOR', 'AUDITOR', 'ANALYST'] },
];
export const DENIED_RE = /You do not have permission to view this page|لا تملك صلاحية عرض هذه الصفحة/;
export const MODULE_ERROR_RE = /Could not load|تعذر تحميل|Application error|Internal Server Error/;
// Test fixture: an active account (test.reception, RECEPTION_OFFICER) used only as the SOP assignee. It is not a credential.
export const SOP_FIXTURE_USER_ID = 'ce5a9fed-c3a0-488c-8aad-f5bed9c1fb28';
