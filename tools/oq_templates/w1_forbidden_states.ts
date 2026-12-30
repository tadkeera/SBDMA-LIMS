// ---- Forbidden-state checks, ANALYST (Station 1C, AT-13) -----------------------------------------
// One test per Wave 1 page that ANALYST is NOT approved for. The route list is read from web/lib/w1/pages.ts by the
// generator (not typed by hand). Read-only: runs without RUN_MUTATING_OQ. Each page must show the permission
// message (role="alert") and render no data table.
const W1_ANALYST_EXCLUDED: string[] = __W1_ANALYST_EXCLUDED__;

for (const route of W1_ANALYST_EXCLUDED) {
  test(`AT-13 forbidden state for ANALYST: ${route}`, { tag: ['@AT-13', '@FORBIDDEN-STATE', '@ANALYST'] }, async ({ page }) => {
    await login(page, 'analyst');
    const res = await page.goto(`/ar${route}`);
    const alert = page.getByRole('alert').filter({ hasText: /لا تملك صلاحية|You do not have permission/ });
    const shown = (await alert.count()) > 0;
    const tables = await page.locator('table').count();
    const pass = shown && tables === 0;
    record({ at: 'AT-13', step: `forbidden state for ANALYST: ${route}`, method: 'GET', path: `/ar${route}`,
      status: res?.status(), outcome: pass ? 'PASS' : 'FAIL', note: `permission_message=${shown} tables=${tables}` });
    expect(shown, 'permission message shown').toBe(true);
    expect(tables, 'no data table rendered').toBe(0);
  });
}
