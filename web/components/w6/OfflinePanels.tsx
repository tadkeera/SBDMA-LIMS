"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { refusalText } from "@/components/w6/ActionPanel";
import { OFFLINE_BLOCKED_OPERATIONS } from "@/lib/domain/wave6";
import {
  DRAFT_OPERATIONS, deleteDraft, listCacheSnapshot, listDrafts, putDraft, saveCacheSnapshot, saveDraft, wipeLocal,
  type CacheRow, type CacheSnapshot, type Draft, type SaveRefusal,
} from "@/lib/offline/idb";

// Station 6C-2 client panels (owner file 39). The browser calls only /api/v1/wf6/ routes (never /rest/v1/).
// Local state lives in IndexedDB (lib/offline/idb.ts). Server refusals are shown through a fixed code whitelist.

type Lang = "ar" | "en";
type Dev = { device_id: string; device_fingerprint: string; device_status: string };

const t = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

const SAVE_REFUSAL: Record<SaveRefusal, { ar: string; en: string }> = {
  OFFLINE_OPERATION_PROHIBITED: { ar: "العملية محظورة دون اتصال (ADR-006): لا يُحفظ هذا النوع مسودةً محلية أبداً.", en: "This operation is prohibited offline (ADR-006): it is never saved as a local draft." },
  OPERATION_NOT_OFFERED: { ar: "هذه العملية غير متاحة للمسودات المحلية.", en: "This operation is not offered for local drafts." },
  FIELD_REQUIRED: { ar: "الحقول المطلوبة غير مكتملة (النوع والمعرّف، والمرجع حتى 200 حرف).", en: "Required fields are missing (type and id; the reference is at most 200 characters)." },
  SECRET_LIKE_VALUE: { ar: "تم رفض القيمة: تبدو كسر أو رمز جلسة، ولا يُخزَّن ذلك محلياً.", en: "Refused: the value looks like a secret or session token, which is never stored locally." },
  QUOTA_EXCEEDED: { ar: "تجاوزت المسودات المحلية الحد المسموح (50). أرسل أو احذف بعضها.", en: "The local draft limit (50) is reached. Send or delete some drafts." },
  STORAGE_UNAVAILABLE: { ar: "التخزين المحلي غير متاح في هذا المتصفح.", en: "Local storage is not available in this browser." },
};

function useOnline(): boolean {
  const [on, setOn] = useState(true);
  useEffect(() => {
    setOn(navigator.onLine);
    const up = () => setOn(true);
    const down = () => setOn(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => { window.removeEventListener("online", up); window.removeEventListener("offline", down); };
  }, []);
  return on;
}

function useMyDevices(): Dev[] {
  const [devices, setDevices] = useState<Dev[]>([]);
  useEffect(() => {
    let alive = true;
    fetch("/api/v1/wf6/offline/devices", { headers: { "x-correlation-id": crypto.randomUUID() } })
      .then((r) => r.json().catch(() => null))
      .then((j) => { if (alive && j?.ok && Array.isArray(j.data)) setDevices(j.data as Dev[]); })
      .catch(() => undefined);
    return () => { alive = false; };
  }, []);
  return devices;
}

export function ConnectionBadge({ lang }: { lang: Lang }) {
  const on = useOnline();
  return (
    <p role="status" data-testid="connection-state" className="card small">
      <strong>{on ? "Online" : "Offline"}</strong>{" "}
      {t(lang, on ? "— متصل بالخادم." : "— غير متصل. العمليات المتصلة فقط معطّلة.", on ? "— connected to the server." : "— not connected. Online-only actions are disabled.")}
    </p>
  );
}

function DeviceSelect({ lang, devices, value, onChange }: { lang: Lang; devices: Dev[]; value: string; onChange: (v: string) => void }) {
  const active = devices.filter((d) => d.device_status === "ACTIVE");
  return (
    <label>
      {t(lang, "الجهاز", "Device")}
      <select value={value} onChange={(e) => onChange(e.target.value)} required data-testid="device-select">
        <option value="">{t(lang, "اختر جهازاً نشطاً", "Select an active device")}</option>
        {active.map((d) => (
          <option key={d.device_id} value={d.device_id}>{d.device_fingerprint.slice(0, 24)} · {d.device_id.slice(0, 8)}</option>
        ))}
      </select>
    </label>
  );
}

/** PG-OFF-DRAFTS: local drafts in IndexedDB, then send to the queue through POST /api/v1/wf6/offline/queue. */
export function DraftsPanel({ lang }: { lang: Lang }) {
  const on = useOnline();
  const devices = useMyDevices();
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [deviceId, setDeviceId] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    try { setDrafts(await listDrafts()); } catch { setMsg({ ok: false, text: SAVE_REFUSAL.STORAGE_UNAVAILABLE[lang] }); }
  }, [lang]);

  useEffect(() => { void reload(); }, [reload]);

  async function onSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const r = await saveDraft({
      entity_type: String(f.get("entity_type") ?? ""),
      entity_id: String(f.get("entity_id") ?? ""),
      operation: String(f.get("operation") ?? ""),
      payload_ref: String(f.get("payload_ref") ?? ""),
      client_version: String(f.get("client_version") ?? ""),
    });
    if (r.ok) {
      setMsg({ ok: true, text: t(lang, "حُفظت مسودة محلية غير معتمدة على هذا الجهاز. لم تُرسل بعد.", "Saved as a local, unapproved draft on this device. Not sent yet.") });
      (e.target as HTMLFormElement).reset();
      await reload();
    } else setMsg({ ok: false, text: SAVE_REFUSAL[r.code][lang] });
  }

  async function markReady(d: Draft) {
    await putDraft({ ...d, state: "READY" });
    await reload();
  }

  async function remove(d: Draft) {
    await deleteDraft(d.id);
    await reload();
  }

  async function sendReady() {
    if (!on) { setMsg({ ok: false, text: t(lang, "لا يمكن الإرسال دون اتصال. ستبقى المسودات جاهزة.", "Cannot send while offline. Drafts stay ready.") }); return; }
    if (!deviceId) { setMsg({ ok: false, text: t(lang, "اختر جهازاً نشطاً أولاً.", "Choose an active device first.") }); return; }
    setBusy(true);
    let sent = 0;
    for (const d of drafts.filter((x) => x.state === "READY")) {
      const r = await fetch("/api/v1/wf6/offline/queue", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-correlation-id": crypto.randomUUID() },
        body: JSON.stringify({
          device_id: deviceId, entity_type: d.entity_type, entity_id: d.entity_id, operation: d.operation,
          payload_ref: d.payload_ref || undefined, idempotency_key: d.idempotency_key, client_version: d.client_version || undefined,
          offline: true,
        }),
      });
      const j = await r.json().catch(() => null);
      if (r.ok && j?.ok && j.data && typeof j.data === "object") {
        const qid = (j.data as { queue_item_id?: string }).queue_item_id;
        await putDraft({ ...d, state: "SENT", queue_item_id: qid });
        sent += 1;
      } else {
        setMsg({ ok: false, text: refusalText(lang, j?.error?.code ?? `HTTP_${r.status}`, r.status) });
        break;
      }
    }
    setBusy(false);
    if (sent > 0) setMsg({ ok: true, text: t(lang, `أُرسلت ${sent} مسودة إلى طابور المزامنة (PG-OFF-QUEUE).`, `${sent} draft(s) sent to the sync queue (PG-OFF-QUEUE).`) });
    await reload();
  }

  return (
    <div style={{ display: "grid", gap: 12 }} data-testid="drafts-panel">
      <ConnectionBadge lang={lang} />
      {msg && <div role={msg.ok ? "status" : "alert"} className="small" data-testid="panel-msg">{msg.text}</div>}
      <form className="card" onSubmit={onSave} style={{ display: "grid", gap: 8 }} data-testid="draft-form">
        <strong>{t(lang, "مسودة محلية جديدة", "New local draft")}</strong>
        <label>{t(lang, "نوع الكيان", "Entity type")}<input name="entity_type" dir="ltr" required /></label>
        <label>{t(lang, "معرّف السجل", "Entity id")}<input name="entity_id" dir="ltr" required /></label>
        <label>
          {t(lang, "العملية", "Operation")}
          <select name="operation" defaultValue="RECORD_NOTE" dir="ltr">
            {[...DRAFT_OPERATIONS, ...OFFLINE_BLOCKED_OPERATIONS].map((op) => (
              <option key={op} value={op}>{op}{(OFFLINE_BLOCKED_OPERATIONS as readonly string[]).includes(op) ? t(lang, " (محظورة دون اتصال)", " (prohibited offline)") : ""}</option>
            ))}
          </select>
        </label>
        <label>{t(lang, "مرجع الحمولة (اختياري، لا أسرار)", "Payload reference (optional, no secrets)")}<input name="payload_ref" dir="ltr" /></label>
        <label>{t(lang, "النسخة الأساسية (اختياري)", "Base version (optional)")}<input name="client_version" dir="ltr" /></label>
        <div><button type="submit">{t(lang, "حفظ مسودة محلية", "Save local draft")}</button></div>
      </form>

      <section className="card" style={{ display: "grid", gap: 8 }}>
        <strong>{t(lang, "المسودات على هذا الجهاز", "Drafts on this device")} ({drafts.length})</strong>
        {drafts.length === 0 && <p className="small muted">{t(lang, "لا توجد مسودات محلية محفوظة على هذا الجهاز.", "No local drafts are saved on this device.")}</p>}
        {drafts.length > 0 && (
          <table>
            <thead><tr><th>{t(lang, "النوع", "Type")}</th><th>{t(lang, "المعرّف", "Id")}</th><th>{t(lang, "العملية", "Operation")}</th><th>{t(lang, "الحالة", "State")}</th><th>{t(lang, "حفظ محلي (UTC)", "Saved locally (UTC)")}</th><th /></tr></thead>
            <tbody>
              {drafts.map((d) => (
                <tr key={d.id}>
                  <td dir="ltr">{d.entity_type}</td><td dir="ltr">{d.entity_id}</td><td dir="ltr">{d.operation}</td>
                  <td>{d.state === "LOCAL_DRAFT" ? t(lang, "مسودة محلية غير معتمدة", "Local draft, not approved") : d.state === "READY" ? t(lang, "جاهزة للمزامنة", "Ready to sync") : t(lang, "أُرسلت", "Sent")}</td>
                  <td dir="ltr">{d.created_at.replace("T", " ").slice(0, 19)}</td>
                  <td>
                    {d.state === "LOCAL_DRAFT" && <button type="button" onClick={() => markReady(d)}>{t(lang, "جاهزة للإرسال", "Mark ready")}</button>}{" "}
                    {d.state !== "SENT" && <button type="button" onClick={() => remove(d)}>{t(lang, "حذف محلي", "Delete locally")}</button>}
                    {d.queue_item_id && <span className="small muted" dir="ltr"> {d.queue_item_id.slice(0, 8)}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <DeviceSelect lang={lang} devices={devices} value={deviceId} onChange={setDeviceId} />
        <div>
          <button type="button" disabled={busy || !on} onClick={sendReady}>
            {busy ? t(lang, "جارٍ الإرسال…", "Sending…") : t(lang, "مزامنة المسودات الجاهزة", "Sync ready drafts")}
          </button>
        </div>
      </section>
    </div>
  );
}

/** PG-OFF-CACHE: server policy rows (SSR) and a local snapshot with an expiry badge. max_age is read as seconds (GAP-6C2-13). */
export function CachePanel({ lang, rows }: { lang: Lang; rows: CacheRow[] }) {
  const [snap, setSnap] = useState<CacheSnapshot[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [now, setNow] = useState<number>(0);
  useEffect(() => { setNow(Date.now()); void listCacheSnapshot().then(setSnap).catch(() => setMsg(SAVE_REFUSAL.STORAGE_UNAVAILABLE[lang])); }, [lang]);

  async function save() {
    try { await saveCacheSnapshot(rows); setSnap(await listCacheSnapshot()); setMsg(t(lang, "حُفظت لقطة سياسة الكاش على هذا الجهاز.", "Cache policy snapshot saved on this device.")); }
    catch { setMsg(SAVE_REFUSAL.STORAGE_UNAVAILABLE[lang]); }
  }
  async function clear() {
    if (!window.confirm(t(lang, "مسح الكاش المحلي والمسودات على هذا الجهاز؟", "Clear the local cache and drafts on this device?"))) return;
    await wipeLocal(); setSnap([]); setMsg(t(lang, "مُسح التخزين المحلي على هذا الجهاز.", "Local storage on this device was cleared."));
  }

  return (
    <div style={{ display: "grid", gap: 12 }} data-testid="cache-panel">
      <ConnectionBadge lang={lang} />
      {msg && <div role="status" className="small">{msg}</div>}
      <section className="card" style={{ display: "grid", gap: 6 }}>
        <strong>{t(lang, "سياسة الكاش من الخادم", "Server cache policy")}</strong>
        {rows.length === 0 ? <p className="small muted">{t(lang, "لا توجد قواعد كاش مسموحة لدورك.", "No cache rules are allowed for your role.")}</p> : (
          <table>
            <thead><tr><th>{t(lang, "العملية", "Operation")}</th><th>{t(lang, "فئة البيانات", "Data class")}</th><th>{t(lang, "وضع دون اتصال", "Offline mode")}</th><th>max_age (s)</th></tr></thead>
            <tbody>{rows.map((r) => <tr key={r.operation + r.data_class}><td dir="ltr">{r.operation}</td><td dir="ltr">{r.data_class}</td><td dir="ltr">{r.offline_mode}</td><td dir="ltr">{r.max_age}</td></tr>)}</tbody>
          </table>
        )}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" onClick={save} disabled={rows.length === 0}>{t(lang, "حفظ لقطة على هذا الجهاز", "Save snapshot on this device")}</button>
          <button type="button" onClick={clear}>{t(lang, "مسح التخزين المحلي", "Clear local storage")}</button>
        </div>
      </section>
      <section className="card" style={{ display: "grid", gap: 6 }}>
        <strong>{t(lang, "اللقطات المحلية", "Local snapshots")}</strong>
        {snap.length === 0 && <p className="small muted">{t(lang, "لا توجد لقطات محلية. حدّث الكاش أثناء الاتصال.", "No local snapshot. Refresh the cache while online.")}</p>}
        {snap.map((s) => {
          const expired = now > 0 && Date.parse(s.captured_at) + s.max_age * 1000 < now;
          return (
            <div key={s.operation} className="small" dir="ltr">
              {s.operation} · {s.captured_at.replace("T", " ").slice(0, 19)} UTC ·{" "}
              {expired
                ? <strong style={{ color: "#a33" }}>{t(lang, "منتهية الصلاحية", "EXPIRED")}</strong>
                : <span>{t(lang, "صالحة", "valid")}</span>}
            </div>
          );
        })}
      </section>
    </div>
  );
}

/** PG-OFF-QUEUE: a server gate check. It sends only the six blocked operations with offline=true. Refusal is the expected result. */
export function GateCheckPanel({ lang }: { lang: Lang }) {
  const devices = useMyDevices();
  const [deviceId, setDeviceId] = useState("");
  const [op, setOp] = useState<string>(OFFLINE_BLOCKED_OPERATIONS[0]);
  const [text, setText] = useState<{ ok: boolean; text: string; ref?: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!deviceId) { setText({ ok: false, text: t(lang, "اختر جهازاً نشطاً أولاً.", "Choose an active device first.") }); return; }
    const corr = crypto.randomUUID();
    setBusy(true);
    const r = await fetch("/api/v1/wf6/offline/queue", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-correlation-id": corr },
      body: JSON.stringify({ device_id: deviceId, entity_type: "GATE_CHECK", entity_id: "6C2-GATE-PROBE", operation: op, idempotency_key: crypto.randomUUID(), client_version: "6C2", offline: true }),
    });
    const j = await r.json().catch(() => null);
    setBusy(false);
    if (r.ok && j?.ok) setText({ ok: false, text: t(lang, "تحذير: الخادم قبل عملية محظورة دون اتصال. يجب مراجعة هذا فوراً.", "Warning: the server accepted a prohibited offline operation. Review this immediately.") });
    else setText({ ok: false, text: refusalText(lang, j?.error?.code ?? `HTTP_${r.status}`, r.status), ref: j?.correlation_id ?? corr });
  }

  return (
    <form className="card" onSubmit={run} style={{ display: "grid", gap: 8 }} data-testid="gate-check">
      <strong>{t(lang, "فحص بوابة الخادم للعمليات المحظورة دون اتصال", "Server gate check for prohibited offline operations")}</strong>
      <p className="small muted">{t(lang, "المتوقع دائماً: رفض. تُسجَّل كل محاولة في سجل تدقيق المزامنة (PG-OFF-HISTORY).", "Expected result: refusal. Every attempt is logged in the sync audit (PG-OFF-HISTORY).")}</p>
      <DeviceSelect lang={lang} devices={devices} value={deviceId} onChange={setDeviceId} />
      <label>
        {t(lang, "العملية", "Operation")}
        <select value={op} onChange={(e) => setOp(e.target.value)} dir="ltr" data-testid="gate-op">
          {OFFLINE_BLOCKED_OPERATIONS.map((x) => <option key={x} value={x}>{x}</option>)}
        </select>
      </label>
      <div><button type="submit" disabled={busy}>{busy ? t(lang, "جارٍ الفحص…", "Checking…") : t(lang, "تشغيل فحص البوابة", "Run gate check")}</button></div>
      {text && <div role={text.ok ? "status" : "alert"} className="small"><div>{text.text}</div>{text.ref && <div className="small muted" dir="ltr">ref: {text.ref}</div>}</div>}
    </form>
  );
}

/** Local wipe of this device (PG-OFF-STATUS). Server-side wipe on logout is not in the 6B API (GAP-6C2-08). */
export function WipeLocalButton({ lang }: { lang: Lang }) {
  const [msg, setMsg] = useState<string | null>(null);
  async function wipe() {
    if (!window.confirm(t(lang, "مسح كل البيانات المحلية على هذا الجهاز؟", "Wipe all local data on this device?"))) return;
    try { await wipeLocal(); setMsg(t(lang, "تم المسح المحلي.", "Local wipe done.")); } catch { setMsg(SAVE_REFUSAL.STORAGE_UNAVAILABLE[lang]); }
  }
  return (
    <div style={{ display: "grid", gap: 6 }}>
      <button type="button" onClick={wipe}>{t(lang, "مسح البيانات المحلية لهذا الجهاز", "Wipe local data on this device")}</button>
      {msg && <div role="status" className="small">{msg}</div>}
    </div>
  );
}
