// Station 4C-3 helpers (DEC-89). Login and persona contexts come from the 4C-2 helpers (same demo accounts).
// Only the evidence folder differs.
import path from 'node:path';
export { personaContext, anonymousContext, ACCOUNTS, type Persona } from '../w4-4c2/helpers';
export const evidenceDir = path.resolve(__dirname, '../../../../tests/evidence/w4-4c3');

export const REPORT_PAGES = [
  { id: 'PG-RPT-INTAKE', route: '/rpt/intake', roles: ['RECEPTION_OFFICER', 'DEPT_MANAGER', 'QA_OFFICER', 'LAB_DIRECTOR', 'AUDITOR'] },
  { id: 'PG-RPT-STATUS', route: '/rpt/status', roles: ['RECEPTION_OFFICER', 'DEPT_MANAGER', 'TECH_REVIEWER', 'QA_OFFICER', 'AUTH_APPROVER', 'LAB_DIRECTOR', 'AUDITOR'] },
  { id: 'PG-RPT-TAT', route: '/rpt/tat', roles: ['DEPT_MANAGER', 'QA_OFFICER', 'LAB_DIRECTOR', 'AUDITOR'] },
  { id: 'PG-RPT-OOS', route: '/rpt/oos', roles: ['QA_OFFICER', 'LAB_DIRECTOR', 'AUTH_APPROVER', 'AUDITOR', 'DEPT_MANAGER'] },
  { id: 'PG-RPT-QC', route: '/rpt/qc', roles: ['QA_OFFICER', 'TECH_REVIEWER', 'DEPT_MANAGER', 'LAB_DIRECTOR', 'AUDITOR'] },
  { id: 'PG-RPT-PRODUCTIVITY', route: '/rpt/productivity', roles: ['LAB_DIRECTOR', 'QA_OFFICER', 'AUDITOR'] },
  { id: 'PG-RPT-INSTR', route: '/rpt/instr', roles: ['INSTRUMENT_OFFICER', 'DEPT_MANAGER', 'QA_OFFICER', 'LAB_DIRECTOR', 'AUDITOR'] },
  { id: 'PG-RPT-REAGENT', route: '/rpt/reagent', roles: ['INVENTORY_OFFICER', 'DEPT_MANAGER', 'QA_OFFICER', 'LAB_DIRECTOR', 'AUDITOR'] },
  { id: 'PG-RPT-STABILITY', route: '/rpt/stability', roles: ['QA_OFFICER', 'DEPT_MANAGER', 'AUTH_APPROVER', 'LAB_DIRECTOR', 'AUDITOR'] },
  { id: 'PG-RPT-COA', route: '/rpt/coa', roles: ['AUTH_APPROVER', 'QA_OFFICER', 'RECEPTION_OFFICER', 'DEPT_MANAGER', 'LAB_DIRECTOR', 'AUDITOR'] },
];
export const DENIED = { ar: 'لا تملك صلاحية عرض هذه الصفحة', en: 'You do not have permission to view this page' };
export const MODULE_ERROR = /Could not load the report|تعذر تحميل التقرير/;
