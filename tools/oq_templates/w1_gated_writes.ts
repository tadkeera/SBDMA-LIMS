// ---- Gated Wave 1 write tests (Station 1C) -------------------------------------------------------
// Only run with RUN_MUTATING_OQ=1, against the SIMULATED Demo data. Every record is tagged SIMULATED and carries the
// run prefix RUN (OQ-W1-<UTC>). Each step is written to tests/evidence/oq-latest/w1-mutating-<RUN>.json.
// Writes go through the real /api/v1 routes with the persona's own session token (no service key).
const BASE = process.env.SMOKE_BASE ?? 'http://localhost:3000';
const PNG_B64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

type Api = { status: number; json: any };

async function api(token: string, method: string, path: string, body?: unknown): Promise<Api> {
  const r = await fetch(BASE + path, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let json: any = null;
  try { json = await r.json(); } catch { json = null; }
  return { status: r.status, json };
}

async function apiForm(token: string, path: string, form: FormData): Promise<Api> {
  const r = await fetch(BASE + path, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form });
  let json: any = null;
  try { json = await r.json(); } catch { json = null; }
  return { status: r.status, json };
}

async function rpc<T = unknown>(token: string, fn: string, body: Record<string, unknown> = {}): Promise<T> {
  const r = await fetch(`${SUPA}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: ANON, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`RPC ${fn} -> ${r.status}`);
  return (await r.json()) as T;
}

/** One step: records the outcome in the evidence file, then asserts the expected HTTP status. */
function step(at: string, name: string, method: string, path: string, res: Api, want: number, note?: string) {
  const outcome = res.status === want ? 'PASS' : 'FAIL';
  record({ at, step: name, method, path, status: res.status, outcome, note: note ?? res.json?.error?.code });
  expect(res.status, `${name} (${method} ${path})`).toBe(want);
}

/** Reference rows needed by the workflow. Fails clearly if the SIMULATED fixture is missing. */
async function refsOf(token: string) {
  const one = async (p: string) => {
    const rows = await restGet<{ id: string }[]>(token, p);
    expect(rows.length, `fixture row missing for ${p}`).toBeGreaterThan(0);
    return rows[0].id;
  };
  return {
    requester: await one('requesters?select=id&limit=1'),
    product: await one('products?select=id&code=eq.DEMO-PRD-01'),
    batch: await one('batches?select=id&batch_no=eq.DEMO-B-001'),
    location: await one('locations?select=id&code=eq.OQ-W1-LOC-01'),
  };
}
type Refs = Awaited<ReturnType<typeof refsOf>>;

/** Request -> submit (with the current version) -> receive. Returns the new sample and its version. */
async function receiveSample(token: string, r: Refs, at: string, tag: string) {
  const created = await api(token, 'POST', '/api/v1/requests', { requester_id: r.requester, reason: `${RUN} SIMULATED ${tag} intake request` });
  expect(created.status, 'create request').toBe(201);
  const rid: string = created.json.data.request_id;
  const [req] = await restGet<{ version: number }[]>(token, `test_requests?select=version&id=eq.${rid}`);
  const sub = await api(token, 'POST', `/api/v1/requests/${rid}/submit`, { expected_version: req.version });
  expect(sub.status, 'submit request').toBe(200);
  const rec = await api(token, 'POST', `/api/v1/requests/${rid}/receive`, {
    type: 'SIMULATED-Serum', product_id: r.product, batch_id: r.batch, quantity: 5, unit_code: 'mg',
    seal_status: 'Seal_Intact', location_id: r.location, notes: `${RUN} SIMULATED ${tag}`,
  });
  expect(rec.status, 'receive sample').toBe(201);
  const sid: string = rec.json.data.sample_id;
  const [s] = await restGet<{ version: number; sample_no: string }[]>(token, `samples?select=version,sample_no&id=eq.${sid}`);
  void at;
  return { rid, sid, sampleNo: rec.json.data.sample_no as string, version: s.version, receiveRes: rec };
}

/** Handover from the custodian (the caller) to a recipient. Returns the handover custody event id. */
async function handoverOf(token: string, sid: string, version: number, toUser: string, loc: string) {
  return api(token, 'POST', `/api/v1/samples/${sid}/handover`, {
    expected_version: version, to_user_id: toUser, to_location_id: loc, seal_status: 'Seal_Intact', notes: `${RUN} SIMULATED handover`,
  });
}

async function withPersona<T>(browser: Parameters<typeof personaContext>[0], who: Parameters<typeof personaContext>[1], fn: (token: string) => Promise<T>): Promise<T> {
  const { ctx } = await personaContext(browser, who);
  try {
    return await fn(await accessTokenOf(ctx));
  } finally {
    await ctx.close();
  }
}

/** Active ANALYST recipient from the server-side recipient list (reception may hand over to an analyst). */
async function analystRecipient(browser: Parameters<typeof personaContext>[0]): Promise<string> {
  const list = await withPersona(browser, 'reception', (t) => rpc<{ user_id: string; role_code: string }[]>(t, 'wf_handover_recipients'));
  const a = list.find((x) => x.role_code === 'ANALYST');
  expect(a, 'an active ANALYST recipient must exist').toBeTruthy();
  return a!.user_id;
}

/** Current version of a sample, read as the given token (the version is never assumed). */
async function versionOf(token: string, sid: string): Promise<number> {
  const [row] = await restGet<{ version: number }[]>(token, `samples?select=version&id=eq.${sid}`);
  return row.version;
}

/** Records a refused direct write. Passes only for 401 or 403 (no grant and no policy path). */
function refused(at: string, name: string, method: string, path: string, status: number) {
  const ok = status === 401 || status === 403;
  record({ at, step: name, method, path, status, outcome: ok ? 'PASS' : 'FAIL' });
  expect(ok, `${name}: got HTTP ${status}`).toBe(true);
}

test('AT-01 gated: receive a SIMULATED sample; stale submit refused (409); SHA-256 evidence upload', { tag: ['@AT-01', '@SIMULATED', '@OQ-W1'] }, async ({ browser }) => {
  test.skip(!MUTATING, MUTATING_SKIP);
  await withPersona(browser, 'reception', async (token) => {
    const r = await refsOf(token);
    const created = await api(token, 'POST', '/api/v1/requests', { requester_id: r.requester, reason: `${RUN} SIMULATED AT-01 intake request` });
    step('AT-01', 'create request in Draft', 'POST', '/api/v1/requests', created, 201);
    const rid: string = created.json.data.request_id;
    const stale = await api(token, 'POST', `/api/v1/requests/${rid}/submit`, { expected_version: 99 });
    step('AT-01', 'stale submit refused (optimistic lock)', 'POST', `/api/v1/requests/${rid}/submit`, stale, 409);
    const [req] = await restGet<{ version: number }[]>(token, `test_requests?select=version&id=eq.${rid}`);
    const sub = await api(token, 'POST', `/api/v1/requests/${rid}/submit`, { expected_version: req.version });
    step('AT-01', 'submit with current version', 'POST', `/api/v1/requests/${rid}/submit`, sub, 200);
    const rec = await api(token, 'POST', `/api/v1/requests/${rid}/receive`, {
      type: 'SIMULATED-Serum', product_id: r.product, batch_id: r.batch, quantity: 5, unit_code: 'mg',
      seal_status: 'Seal_Intact', location_id: r.location, notes: `${RUN} SIMULATED AT-01`,
    });
    step('AT-01', 'receive sample (sample_no assigned)', 'POST', `/api/v1/requests/${rid}/receive`, rec, 201, rec.json?.data?.sample_no);
    expect(rec.json.data.sample_no).toMatch(/^SMP-\d{4}-\d{5}$/);
    const sid: string = rec.json.data.sample_id;
    const [s] = await restGet<{ version: number; status: string }[]>(token, `samples?select=version,status&id=eq.${sid}`);
    expect(s.status).toBe('Received');

    const png = Buffer.from(PNG_B64, 'base64');
    const expected = createHash('sha256').update(png).digest('hex');
    const form = new FormData();
    form.append('file', new Blob([png], { type: 'image/png' }), 'SIMULATED-receipt.png');
    form.append('title', `${RUN} SIMULATED receipt evidence`);
    form.append('expected_version', String(s.version));
    const up = await apiForm(token, `/api/v1/samples/${sid}/evidence`, form);
    step('AT-01', 'evidence upload (PNG) registered with SHA-256', 'POST', `/api/v1/samples/${sid}/evidence`, up, 201,
      `hash_match=${up.json?.data?.content_hash === expected}`);
    expect(up.json.data.content_hash).toBe(expected);
  });
});

test('AT-02 gated: intake decisions; reject needs a reason (422); stale status refused (409); rejection recorded', { tag: ['@AT-02', '@SIMULATED', '@OQ-W1'] }, async ({ browser }) => {
  test.skip(!MUTATING, MUTATING_SKIP);
  await withPersona(browser, 'reception', async (token) => {
    const r = await refsOf(token);
    const s = await receiveSample(token, r, 'AT-02', 'AT-02');
    const acc = await api(token, 'POST', `/api/v1/samples/${s.sid}/status`, { expected_version: s.version, to: 'Under_Accession' });
    step('AT-02', 'move to Under_Accession', 'POST', `/api/v1/samples/${s.sid}/status`, acc, 200);
    const v = await versionOf(token, s.sid);
    const noReason = await api(token, 'POST', `/api/v1/samples/${s.sid}/status`, { expected_version: v, to: 'Rejected', reason: 'too short' });
    step('AT-02', 'rejection without a reason refused', 'POST', `/api/v1/samples/${s.sid}/status`, noReason, 422);
    const stale = await api(token, 'POST', `/api/v1/samples/${s.sid}/status`, { expected_version: s.version, to: 'Rejected', reason: `${RUN} SIMULATED rejection reason` });
    step('AT-02', 'stale version refused (optimistic lock)', 'POST', `/api/v1/samples/${s.sid}/status`, stale, 409);
    const rej = await api(token, 'POST', `/api/v1/samples/${s.sid}/status`, { expected_version: v, to: 'Rejected', reason: `${RUN} SIMULATED rejection reason` });
    step('AT-02', 'rejection with reason recorded', 'POST', `/api/v1/samples/${s.sid}/status`, rej, 200);
    const [row] = await restGet<{ status: string }[]>(token, `samples?select=status&id=eq.${s.sid}`);
    expect(row.status).toBe('Rejected');
  });
});

test('AT-30 gated: handover to ANALYST, recipient acknowledges, second acknowledgement refused (409)', { tag: ['@AT-30', '@SIMULATED', '@OQ-W1'] }, async ({ browser }) => {
  test.skip(!MUTATING, MUTATING_SKIP);
  const refs = await withPersona(browser, 'reception', refsOf);
  const s = await withPersona(browser, 'reception', (t) => receiveSample(t, refs, 'AT-30', 'AT-30'));
  const analyst = await analystRecipient(browser);
  const ho = await withPersona(browser, 'reception', (t) => handoverOf(t, s.sid, s.version, analyst, refs.location));
  step('AT-30', 'handover to ANALYST recorded', 'POST', `/api/v1/samples/${s.sid}/handover`, ho, 201);
  const eid: string = ho.json.data.event_id;
  await withPersona(browser, 'analyst', async (t) => {
    const ack = await api(t, 'POST', `/api/v1/custody/${eid}/acknowledge`, { observed_seal_status: 'Seal_Intact' });
    step('AT-30', 'recipient acknowledges receipt', 'POST', `/api/v1/custody/${eid}/acknowledge`, ack, 201);
    const again = await api(t, 'POST', `/api/v1/custody/${eid}/acknowledge`, { observed_seal_status: 'Seal_Intact' });
    step('AT-30', 'second acknowledgement refused (409)', 'POST', `/api/v1/custody/${eid}/acknowledge`, again, 409);
  });
  const [ev] = await withPersona(browser, 'reception', (t) => restGet<{ event_type: string }[]>(t, `custody_events?select=event_type&id=eq.${eid}`));
  expect(ev.event_type).toBe('HANDOVER');
});

test('AT-31 gated: custody events cannot be changed directly; QA correction adds a linked event and leaves the original', { tag: ['@AT-31', '@SIMULATED', '@OQ-W1'] }, async ({ browser }) => {
  test.skip(!MUTATING, MUTATING_SKIP);
  const refs = await withPersona(browser, 'reception', refsOf);
  const s = await withPersona(browser, 'reception', (t) => receiveSample(t, refs, 'AT-31', 'AT-31'));
  const analyst = await analystRecipient(browser);
  const ho = await withPersona(browser, 'reception', (t) => handoverOf(t, s.sid, s.version, analyst, refs.location));
  const eid: string = ho.json?.data?.event_id ?? '';
  expect(eid, 'handover event id').toMatch(/^[0-9a-f-]{36}$/);
  const before = await withPersona(browser, 'reception', (t) => restGet<{ notes: string }[]>(t, `custody_events?select=notes&id=eq.${eid}`));
  for (const who of ['reception', 'qa'] as const) {
    await withPersona(browser, who, async (t) => {
      const upd = await restWriteStatus(t, 'PATCH', `custody_events?id=eq.${eid}`, { notes: `${RUN} SIMULATED tamper` });
      refused('AT-31', `direct UPDATE on custody_events refused (${who})`, 'PATCH', 'rest/v1/custody_events', upd);
      const del = await restWriteStatus(t, 'DELETE', `custody_events?id=eq.${eid}`);
      refused('AT-31', `direct DELETE on custody_events refused (${who})`, 'DELETE', 'rest/v1/custody_events', del);
    });
  }
  const after = await withPersona(browser, 'reception', (t) => restGet<{ notes: string }[]>(t, `custody_events?select=notes&id=eq.${eid}`));
  expect(after[0].notes).toBe(before[0].notes);
  const corr = await withPersona(browser, 'qa', (t) => api(t, 'POST', `/api/v1/custody/${eid}/correct`, { reason: `${RUN} SIMULATED correction reason` }));
  step('AT-31', 'QA correction creates a linked event', 'POST', `/api/v1/custody/${eid}/correct`, corr, 201,
    `original_kept=${corr.json?.data?.original_event_id === eid}`);
  expect(corr.json.data.original_event_id).toBe(eid);
});

test('AT-32 gated: seal mismatch at acknowledgement opens a quality event, holds the sample and blocks intake', { tag: ['@AT-32', '@SIMULATED', '@OQ-W1'] }, async ({ browser }) => {
  test.skip(!MUTATING, MUTATING_SKIP);
  const refs = await withPersona(browser, 'reception', refsOf);
  const s = await withPersona(browser, 'reception', (t) => receiveSample(t, refs, 'AT-32', 'AT-32'));
  const analyst = await analystRecipient(browser);
  const ho = await withPersona(browser, 'reception', (t) => handoverOf(t, s.sid, s.version, analyst, refs.location));
  step('AT-32', 'handover recorded with Seal_Intact', 'POST', `/api/v1/samples/${s.sid}/handover`, ho, 201);
  const eid: string = ho.json.data.event_id;
  const codes = await withPersona(browser, 'reception', (t) => restGet<{ code: string }[]>(t, 'custody_condition_codes?select=code&active=eq.true'));
  const code = codes.map((c) => c.code).find((c) => /^[A-Z_]{2,40}$/.test(c));
  expect(code, 'an active condition code must exist').toBeTruthy();
  await withPersona(browser, 'analyst', async (t) => {
    const ack = await api(t, 'POST', `/api/v1/custody/${eid}/acknowledge`, { observed_seal_status: 'Seal_Broken', condition_code: code });
    step('AT-32', 'mismatched seal acknowledged (Seal_Broken vs Seal_Intact)', 'POST', `/api/v1/custody/${eid}/acknowledge`, ack, 201);
  });
  const [row] = await withPersona(browser, 'reception', (t) => restGet<{ status: string }[]>(t, `samples?select=status&id=eq.${s.sid}`));
  expect(row.status).toBe('On_Hold');
  const qe = await withPersona(browser, 'qa', (t) => restGet<{ type: string; status: string }[]>(t, `quality_events?select=type,status&sample_id=eq.${s.sid}`));
  const open = qe.find((q) => q.type === 'CUSTODY_NONCONFORMANCE' && q.status === 'Open');
  record({ at: 'AT-32', step: 'quality event CUSTODY_NONCONFORMANCE opened (QA view)', outcome: open ? 'PASS' : 'FAIL', note: `rows=${qe.length}` });
  expect(open, 'quality event opened').toBeTruthy();
  const blocked = await withPersona(browser, 'reception', async (t) =>
    api(t, 'POST', `/api/v1/samples/${s.sid}/status`, { expected_version: await versionOf(t, s.sid), to: 'Under_Accession' }));
  step('AT-32', 'intake blocked while the sample is On_Hold (reception)', 'POST', `/api/v1/samples/${s.sid}/status`, blocked, 403);
});
