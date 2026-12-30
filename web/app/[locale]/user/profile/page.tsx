import { createSupabaseServerClient } from "@/lib/supabase/server";
import { guard, T } from "@/lib/w1/core";
import { Frame, Section, Empty, ErrorState } from "@/lib/w1/ui";
import { fmtDateTime } from "@/lib/w1/format";
import PasswordForm from "./PasswordForm";

// PG-USER-PROFILE: own profile only (RLS: users_read_own_or_superadmin). Roles and status are read-only here.
export default async function ProfilePage() {
  const g = await guard("/user/profile");
  const { lang, user } = g;
  if (!user) return null;
  const supa = await createSupabaseServerClient();
  const [{ data: { user: authUser } }, { data: assigned, error }] = await Promise.all([
    supa.auth.getUser(),
    supa.from("user_roles").select("scope_type, scope_id, roles(code, name)"),
  ]);
  const roles = (assigned ?? []) as unknown as { scope_type: string | null; scope_id: string | null; roles: { code: string; name: string } | null }[];
  return (
    <Frame g={g}>
      <Section title={T(lang, "البيانات الشخصية", "Personal details")}>
        <dl className="small">
          <dt>{T(lang, "اسم المستخدم", "Username")}</dt><dd dir="ltr">{user.displayName}</dd>
          <dt>{T(lang, "البريد الإلكتروني", "E-mail")}</dt><dd dir="ltr">{user.email}</dd>
          <dt>{T(lang, "آخر تسجيل دخول", "Last sign-in")}</dt><dd>{fmtDateTime(authUser?.last_sign_in_at, lang)}</dd>
          <dt>{T(lang, "المصادقة الثنائية (TOTP)", "Two-factor (TOTP)")}</dt>
          <dd>{T(lang, "غير مفعلة. تسجيل جهاز MFA لم يُبنَ بعد (DEC-25).", "Not enabled. MFA enrolment is not built yet (DEC-25).")}</dd>
        </dl>
      </Section>
      <Section title={T(lang, "الأدوار والنطاقات المسندة (قراءة فقط)", "Assigned roles and scopes (read only)")}>
        {error ? (
          <ErrorState text={T(lang, "تعذر تحميل الأدوار. رمز تتبع الخطأ مسجّل.", "Could not load roles.")} />
        ) : roles.length === 0 ? (
          <Empty text={T(lang, "لا توجد أدوار مسندة لحسابك بعد. تواصل مع مسؤول النظام.", "No roles are assigned to your account yet. Contact a system administrator.")} />
        ) : (
          <ul>
            {roles.map((r, i) => (
              <li key={i}>
                <strong>{r.roles?.code ?? "—"}</strong> {r.roles?.name ? `· ${r.roles.name}` : ""}{" "}
                <span className="muted small">({r.scope_type ?? T(lang, "عام", "global")})</span>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title={T(lang, "تغيير كلمة المرور", "Change password")}>
        <PasswordForm lang={lang} />
      </Section>
      <Section title={T(lang, "التفضيلات", "Preferences")}>
        <p className="small">
          {T(lang, "اللغة الحالية: العربية (RTL). التخزين بالتوقيت العالمي UTC، والعرض بتوقيت الموقع Asia/Aden (BR-13).", "Current language: English (LTR). Stored in UTC, shown in the site time zone Asia/Aden (BR-13).")}
        </p>
      </Section>
    </Frame>
  );
}
