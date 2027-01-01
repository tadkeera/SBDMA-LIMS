"use client";
// Station 5C-2 (DEC-97): PG-NOTIF-INBOX actions. Lists the caller's own unread items and marks one as read through
// POST /api/v1/wf5/notifications/{id}/read. The database only changes the caller's own unread rows (DEC-35, 0045).
import { useState } from "react";
import { useRouter } from "next/navigation";

type Row = Record<string, unknown>;
type Lang = "ar" | "en";

export default function NotifInbox({ lang, rows }: { lang: Lang; rows: Row[] }) {
  const ar = lang === "ar";
  const t = (a: string, e: string) => (ar ? a : e);
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const unread = rows.filter((r) => r.status === "Unread");

  async function markRead(id: string) {
    setBusy(id);
    setMsg(null);
    try {
      const r = await fetch(`/api/v1/wf5/notifications/${id}/read`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
      if (r.ok) {
        setMsg({ tone: "ok", text: t("تم تحديد الإشعار كمقروء.", "Notification marked as read.") });
        router.refresh();
      } else {
        const j = await r.json().catch(() => null);
        setMsg({ tone: "err", text: t(`تم الرفض من الخادم (${j?.error?.code ?? r.status}).`, `Refused by the server (${j?.error?.code ?? r.status}).`) });
      }
    } catch {
      setMsg({ tone: "err", text: t("تعذر الاتصال بالخادم.", "Could not reach the server.") });
    }
    setBusy(null);
  }

  return (
    <section className="card">
      <h2>{t("غير المقروءة", "Unread")}</h2>
      {unread.length === 0 ? (
        <p className="muted">{t("لا توجد إشعارات غير مقروءة.", "No unread notifications.")}</p>
      ) : (
        <ul>
          {unread.map((n) => {
            const id = String(n.id);
            return (
              <li key={id}>
                <span dir="ltr">{String(n.id).slice(0, 8)}…</span>{" "}
                <button type="button" disabled={busy !== null} onClick={() => markRead(id)}>
                  {busy === id ? t("جارٍ…", "Working…") : t("تحديد كمقروء", "Mark as read")}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {msg ? <p role={msg.tone === "err" ? "alert" : "status"} className={msg.tone === "err" ? "card alert" : "card"}>{msg.text}</p> : null}
    </section>
  );
}
