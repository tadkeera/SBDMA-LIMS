import Link from "next/link";
import type { ReactNode } from "react";
import LangSwitch from "@/components/LangSwitch";
import { SignOutForm } from "@/components/w6/SignOutForm";
import type { Lang } from "@/lib/i18n";
import type { SessionUser } from "@/lib/session";
import { W1_PAGES, type W1Page } from "./pages";
import { IS_PRODUCTION } from "@/lib/env-mode";
import { SITE_TZ, nowUtc } from "./format";

/** Environment label. Demo/simulated banners are hidden when APP_ENV=production (DEC-64 item 2). Record markers stay (DEC-07). */
export function EnvBanner({ lang }: { lang: Lang }) {
  // DEC-115: NEXT_PUBLIC_APP_ENV is inlined at build time (server and client), so the banner no longer depends on a
  // runtime read. APP_ENV stays as a fallback for older environments.
  const env = process.env.NEXT_PUBLIC_APP_ENV ?? process.env.APP_ENV ?? "development";
  if (env === "production") return null;
  return (
    <div className="banner" role="note">
      {lang === "ar"
        ? `بيئة ${env === "staging" ? "الاختبار (Staging)" : "التطوير والتحقق"}: بيانات محاكاة فقط (SIMULATED).`
        : `${env === "staging" ? "Staging" : "Development and validation"} environment: simulated data only (SIMULATED).`}
    </div>
  );
}

const MODULE_LABEL: Record<string, { ar: string; en: string }> = {
  CC: { ar: "الحساب والإعدادات", en: "Account and settings" },
  M01: { ar: "لوحات القيادة", en: "Dashboards" },
  M02: { ar: "العينات", en: "Samples" },
  M16: { ar: "سلسلة الحيازة", en: "Chain of custody" },
  M03: { ar: "المنتجات والمصنّعون", en: "Products and manufacturers" },
  M04: { ar: "الأقسام", en: "Departments" },
  M09: { ar: "الثباتية", en: "Stability" },
  M05: { ar: "الاختبارات والطرق", en: "Tests and methods" },
  M06: { ar: "المواصفات القياسية", en: "Specifications" },
  M07: { ar: "الأجهزة والموارد", en: "Instruments and resources" },
  M11: { ar: "المراجعة والاعتماد", en: "Review and approval" },
  M12: { ar: "شهادات التحليل", en: "Certificates of analysis" },
  M14: { ar: "التقارير والتحليلات", en: "Reports and analytics" },
  M13: { ar: "التدريب والكفاءة", en: "Training and competency" },
};

export function Shell({ lang, user, active, children }: { lang: Lang; user: SessionUser | null; active: W1Page; children: ReactNode }) {
  const roles = user?.roles ?? [];
  const visible = W1_PAGES.filter((p) => p.nav && (p.roles === "any" || p.roles.some((r) => roles.includes(r))));
  const groups = ["CC", "M01", "M02", "M03", "M04", "M05", "M07", "M11", "M12", "M13", "M14", "M16"].map((m) => ({ m, items: visible.filter((p) => p.module === m) })).filter((g) => g.items.length);
  return (
    <div className="w1-root">
      <EnvBanner lang={lang} />
      <div className="shell">
        <aside className="sidebar">
          <div className="brand">
            {lang === "ar" ? "نظام إدارة المختبر" : "SBDMA-LIMS"}
            {!IS_PRODUCTION && <small>SIMULATED</small>}
          </div>
          <nav className="nav" aria-label="main">
            {groups.map((g) => (
              <div key={g.m} className="nav-group">
                <div className="nav-head">{lang === "ar" ? MODULE_LABEL[g.m].ar : MODULE_LABEL[g.m].en}</div>
                {g.items.map((p) => (
                  <Link key={p.id} href={`/${lang}${p.route}`} aria-current={p.id === active.id ? "page" : undefined} className={p.id === active.id ? "active" : undefined}>
                    {lang === "ar" ? p.ar : p.en}
                  </Link>
                ))}
              </div>
            ))}
          </nav>
        </aside>
        <div className="main">
          <header className="topbar">
            <div className="who">
              <strong>{user ? user.displayName : lang === "ar" ? "زائر" : "Guest"}</strong>
              <span>
                {lang === "ar" ? "الأدوار" : "Roles"}: {roles.length ? roles.join(", ") : lang === "ar" ? "بدون دور" : "none"}
              </span>
            </div>
            <div className="actions">
              <LangSwitch current={lang} />
              {user && (
                <SignOutForm>
                  <button className="btn" type="submit">{lang === "ar" ? "تسجيل الخروج" : "Sign out"}</button>
                </SignOutForm>
              )}
            </div>
          </header>
          <div className="content">
            <h1>{lang === "ar" ? active.ar : active.en}</h1>
            <p className="muted small">{active.id} · {lang === "ar" ? "المنطقة الزمنية" : "Site time zone"}: {SITE_TZ}</p>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

/** STD-21 report header: source, period, update time (UTC). */
export function Std21({ lang, source, period, generated }: { lang: Lang; source: string; period?: string; generated?: string }) {
  return (
    <div className="std21 card small">
      <div><strong>{lang === "ar" ? "المصدر" : "Source"}:</strong> {source}</div>
      <div><strong>{lang === "ar" ? "الفترة" : "Period"}:</strong> {period ?? (lang === "ar" ? "كل الفترات المتاحة" : "all available periods")}</div>
      <div><strong>{lang === "ar" ? "وقت التحديث" : "Updated"}:</strong> {generated ?? nowUtc()}</div>
    </div>
  );
}

export function Forbidden({ lang }: { lang: Lang }) {
  return (
    <div className="state card" role="alert">
      {lang === "ar" ? "لا تملك صلاحية عرض هذه الصفحة. يمكن لمسؤول النظام منح الدور المناسب." : "You do not have permission to view this page. A system administrator can assign the right role."}
    </div>
  );
}

export function Empty({ text }: { text: string }) {
  return <div className="state card muted">{text}</div>;
}

export function ErrorState({ text }: { text: string }) {
  return <div className="state card alert" role="alert">{text}</div>;
}

export function Table({ head, rows, empty }: { head: string[]; rows: ReactNode[][]; empty: string }) {
  if (!rows.length) return <Empty text={empty} />;
  return (
    <div className="card table-wrap">
      <table>
        <thead>
          <tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Kpi({ label, value, note }: { label: string; value: ReactNode; note?: string }) {
  return (
    <div className="card kpi">
      <div className="muted small">{label}</div>
      <div className="kpi-value">{value}</div>
      {note && <div className="small muted">{note}</div>}
    </div>
  );
}

export function Badge({ children, tone }: { children: ReactNode; tone?: "ok" | "warn" | "bad" }) {
  return <span className={`badge ${tone ?? ""}`}>{children}</span>;
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card section">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

/** Page frame: shell plus the approved-role check. Forbidden users see the shell and a permission message. */
import type { Guard } from "./core";
export function Frame({ g, children }: { g: Guard; children: ReactNode }) {
  return (
    <Shell lang={g.lang} user={g.user} active={g.page}>
      {g.ok ? children : <Forbidden lang={g.lang} />}
    </Shell>
  );
}
