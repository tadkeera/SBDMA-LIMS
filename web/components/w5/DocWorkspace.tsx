"use client";
// Station 5C-2 (DEC-97): shared workspace for M22 screens PG-DOC-CONTROL, PG-DOC-LIBRARY, PG-DOC-REVIEW and PG-DOC-TRAINING.
// Every read and write goes to /api/v1/wf5/ with the caller's session cookie. The database (wf_require_role) decides;
// the UI only hides controls the role cannot use, and shows the server's refusal code when a call is refused.
// No /rest/v1/ calls. The file hash is computed in the browser (SHA-256); the file itself is not uploaded in 5C-2.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Row = Record<string, unknown>;
export type DocMode = "library" | "control" | "review" | "training";
type Lang = "ar" | "en";

const cell = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : String(v));

async function getJson(url: string): Promise<{ ok: true; data: Row[] } | { ok: false; code: string }> {
  try {
    const r = await fetch(url, { cache: "no-store" });
    if (r.ok) {
      const j = await r.json().catch(() => null);
      return { ok: true, data: (Array.isArray(j?.data) ? j.data : []) as Row[] };
    }
    const j = await r.json().catch(() => null);
    return { ok: false, code: j?.error?.code ?? `HTTP_${r.status}` };
  } catch {
    return { ok: false, code: "NETWORK" };
  }
}

async function sha256Hex(file: File): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function Table({ rows, cols, empty }: { rows: Row[]; cols: string[]; empty: string }) {
  if (rows.length === 0) return <p className="muted">{empty}</p>;
  return (
    <div style={{ overflowX: "auto" }}>
      <table>
        <thead>
          <tr>{cols.map((c) => <th key={c}>{c}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={String(r.id ?? i)}>
              {cols.map((c) => <td key={c} dir={typeof r[c] === "number" ? "ltr" : undefined}>{cell(r[c])}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function DocWorkspace({ lang, mode, docs, roles }: { lang: Lang; mode: DocMode; docs: Row[]; roles: string[] }) {
  const ar = lang === "ar";
  const t = (a: string, e: string) => (ar ? a : e);
  const router = useRouter();
  const can = {
    create: roles.includes("QA_OFFICER"),
    review: roles.includes("TECH_REVIEWER") || roles.includes("QA_OFFICER"),
    assign: roles.includes("QA_OFFICER") || roles.includes("TRAINING_COORDINATOR"),
  };

  const [docId, setDocId] = useState<string>(String(docs[0]?.id ?? ""));
  const [versions, setVersions] = useState<{ ok: boolean; rows: Row[]; code?: string }>({ ok: true, rows: [] });
  const [extra, setExtra] = useState<{ ok: boolean; rows: Row[]; code?: string }>({ ok: true, rows: [] });
  const [versionId, setVersionId] = useState<string>("");
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Form state
  const [vLabel, setVLabel] = useState("");
  const [vKey, setVKey] = useState("");
  const [vHash, setVHash] = useState("");
  const [vReason, setVReason] = useState("");
  const [rDecision, setRDecision] = useState<"REVIEWED" | "RETURNED">("REVIEWED");
  const [rComment, setRComment] = useState("");
  const [sUser, setSUser] = useState("");
  const [sDue, setSDue] = useState("");
  const [sReason, setSReason] = useState("");

  async function loadVersions(id: string) {
    if (!id) return;
    // Training mode (DEC-98): the versions read is not part of this screen and the training coordinator is not allowed it.
    if (mode !== "training") {
      const v = await getJson(`/api/v1/wf5/documents/${id}/versions`);
      setVersions(v.ok ? { ok: true, rows: v.data } : { ok: false, rows: [], code: v.code });
    }
    if (mode === "training") {
      const s = await getJson(`/api/v1/wf5/documents/${id}/sop`);
      setExtra(s.ok ? { ok: true, rows: s.data } : { ok: false, rows: [], code: s.code });
    }
  }
  async function loadReviews(vid: string) {
    if (!vid) return;
    const r = await getJson(`/api/v1/wf5/versions/${vid}/reviews`);
    setExtra(r.ok ? { ok: true, rows: r.data } : { ok: false, rows: [], code: r.code });
  }

  useEffect(() => {
    setMsg(null);
    loadVersions(docId);
    setVersionId("");
    setExtra({ ok: true, rows: [] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docId]);

  useEffect(() => {
    if (mode === "review") loadReviews(versionId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [versionId]);

  async function post(url: string, body: unknown, done: string) {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      if (r.ok) {
        setMsg({ tone: "ok", text: done });
        router.refresh();
        await loadVersions(docId);
        if (mode === "review") await loadReviews(versionId);
      } else {
        const j = await r.json().catch(() => null);
        const code = j?.error?.code ?? `HTTP_${r.status}`;
        setMsg({ tone: "err", text: t(`تم الرفض من الخادم (${code}).`, `Refused by the server (${code}).`) });
      }
    } catch {
      setMsg({ tone: "err", text: t("تعذر الاتصال بالخادم.", "Could not reach the server.") });
    }
    setBusy(false);
  }

  const docOptions = docs.map((d) => ({ id: String(d.id), label: `${cell(d.title)} · ${cell(d.type)}` }));
  const versionOptions = versions.rows.map((v) => ({ id: String(v.id), label: `v${cell(v.version_no)} · ${cell(v.version_label)}` }));

  return (
    <div>
      {docs.length === 0 ? (
        <p className="muted">{t("لا توجد وثائق للعرض.", "No documents to show.")}</p>
      ) : (
        <section className="card">
          <p>
            <label>
              {t("الوثيقة", "Document")}{" "}
              <select name="doc" dir="ltr" value={docId} onChange={(e) => setDocId(e.target.value)}>
                {docOptions.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
              </select>
            </label>
          </p>
          {mode !== "training" ? (
            <>
              <h2>{t("إصدارات الوثيقة", "Document versions")}</h2>
              {versions.ok ? (
                <Table rows={versions.rows} cols={["version_no", "version_label", "content_hash", "created_at"]} empty={t("لا توجد إصدارات.", "No versions.")} />
              ) : (
                <p className="card alert" role="alert">{t(`تعذر تحميل الإصدارات (${versions.code}).`, `Could not load versions (${versions.code}).`)}</p>
              )}
            </>
          ) : null}
        </section>
      )}

      {mode === "control" && can.create && docs.length > 0 ? (
        <form
          className="card"
          id="f-version"
          aria-label={t("إنشاء إصدار جديد", "Create a new version")}
          onSubmit={(e) => {
            e.preventDefault();
            post(
              `/api/v1/wf5/documents/${docId}/versions`,
              { version_label: vLabel, storage_key: vKey, content_hash: vHash, reason: vReason },
              t("تم إنشاء الإصدار.", "Version created."),
            );
          }}
        >
          <h2>{t("إنشاء إصدار جديد", "Create a new version")}</h2>
          <p className="muted">{t("الملف لا يُرفع في هذه المحطة (GAP-5C2-DOC-UPLOAD). تُحسب بصمة SHA-256 في المتصفح وتُسجَّل مع مرجع التخزين.", "The file is not uploaded in this station (GAP-5C2-DOC-UPLOAD). The SHA-256 fingerprint is computed in the browser and stored with the storage reference.")}</p>
          <p><label>{t("اسم الإصدار", "Version label")} <input name="version_label" type="text" dir="ltr" value={vLabel} onChange={(e) => setVLabel(e.target.value)} /></label></p>
          <p><label>{t("مرجع التخزين", "Storage reference")} <input name="storage_key" type="text" dir="ltr" value={vKey} onChange={(e) => setVKey(e.target.value)} /></label></p>
          <p>
            <label>
              {t("ملف لحساب البصمة", "File to fingerprint")}{" "}
              <input
                name="file"
                type="file"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  setVHash(f ? await sha256Hex(f) : "");
                }}
              />
            </label>
          </p>
          <p><label>SHA-256 <input name="content_hash" type="text" dir="ltr" readOnly value={vHash} /></label></p>
          <p><label>{t("السبب (5 أحرف على الأقل)", "Reason (at least 5 characters)")} <input name="reason" type="text" value={vReason} onChange={(e) => setVReason(e.target.value)} /></label></p>
          <button type="submit" disabled={busy || !docId || vLabel.trim() === "" || !/^[0-9a-f]{64}$/.test(vHash) || vReason.trim().length < 5}>
            {busy ? t("جارٍ التنفيذ…", "Working…") : t("إنشاء الإصدار", "Create version")}
          </button>
        </form>
      ) : null}

      {mode === "review" && docs.length > 0 ? (
        <section className="card">
          <h2>{t("المراجعات", "Reviews")}</h2>
          <p>
            <label>
              {t("الإصدار", "Version")}{" "}
              <select name="version" dir="ltr" value={versionId} onChange={(e) => setVersionId(e.target.value)}>
                <option value="">{t("— اختر إصداراً —", "— choose a version —")}</option>
                {versionOptions.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
              </select>
            </label>
          </p>
          {versionId ? (
            extra.ok ? (
              <Table rows={extra.rows} cols={["decision", "comment", "reviewed_at"]} empty={t("لا توجد مراجعات لهذا الإصدار.", "No reviews for this version.")} />
            ) : (
              <p className="card alert" role="alert">{t(`تعذر تحميل المراجعات (${extra.code}).`, `Could not load reviews (${extra.code}).`)}</p>
            )
          ) : null}
          {can.review && versionId ? (
            <form
              id="f-review"
              aria-label={t("تسجيل مراجعة", "Record a review")}
              onSubmit={(e) => {
                e.preventDefault();
                post(`/api/v1/wf5/versions/${versionId}/reviews`, { decision: rDecision, comment: rComment }, t("تم تسجيل المراجعة.", "Review recorded."));
              }}
            >
              <p>
                <label>
                  {t("القرار", "Decision")}{" "}
                  <select name="decision" dir="ltr" value={rDecision} onChange={(e) => setRDecision(e.target.value as "REVIEWED" | "RETURNED")}>
                    <option value="REVIEWED">REVIEWED</option>
                    <option value="RETURNED">RETURNED</option>
                  </select>
                </label>
              </p>
              <p><label>{t("الملاحظة (5 أحرف على الأقل)", "Comment (at least 5 characters)")} <input name="comment" type="text" value={rComment} onChange={(e) => setRComment(e.target.value)} /></label></p>
              <button type="submit" disabled={busy || rComment.trim().length < 5}>{busy ? t("جارٍ التنفيذ…", "Working…") : t("تسجيل المراجعة", "Record review")}</button>
            </form>
          ) : null}
        </section>
      ) : null}

      {mode === "training" && docs.length > 0 ? (
        <section className="card">
          <h2>{t("تكليفات SOP", "SOP assignments")}</h2>
          {extra.ok ? (
            <Table rows={extra.rows} cols={["user_id", "status", "due_at", "reason", "assigned_at"]} empty={t("لا توجد تكليفات لهذه الوثيقة.", "No assignments for this document.")} />
          ) : (
            <p className="card alert" role="alert">{t(`تعذر تحميل التكليفات (${extra.code}).`, `Could not load assignments (${extra.code}).`)}</p>
          )}
          {can.assign ? (
            <form
              id="f-sop"
              aria-label={t("إسناد تكليف SOP", "Assign an SOP")}
              onSubmit={(e) => {
                e.preventDefault();
                post(
                  `/api/v1/wf5/documents/${docId}/sop`,
                  { user_id: sUser.trim(), due_at: new Date(sDue).toISOString(), reason: sReason },
                  t("تم إسناد التكليف.", "Assignment created."),
                );
              }}
            >
              <p><label>{t("معرّف المستخدم النشط (UUID)", "Active user id (UUID)")} <input name="user_id" type="text" dir="ltr" value={sUser} onChange={(e) => setSUser(e.target.value)} /></label></p>
              <p><label>{t("تاريخ الاستحقاق", "Due date")} <input name="due_at" type="datetime-local" dir="ltr" value={sDue} onChange={(e) => setSDue(e.target.value)} /></label></p>
              <p><label>{t("السبب (5 أحرف على الأقل)", "Reason (at least 5 characters)")} <input name="reason" type="text" value={sReason} onChange={(e) => setSReason(e.target.value)} /></label></p>
              <button type="submit" disabled={busy || !/^[0-9a-f-]{36}$/i.test(sUser.trim()) || !sDue || sReason.trim().length < 5}>
                {busy ? t("جارٍ التنفيذ…", "Working…") : t("إسناد", "Assign")}
              </button>
            </form>
          ) : null}
        </section>
      ) : null}

      {msg ? <p role={msg.tone === "err" ? "alert" : "status"} className={msg.tone === "err" ? "card alert" : "card"}>{msg.text}</p> : null}
    </div>
  );
}
