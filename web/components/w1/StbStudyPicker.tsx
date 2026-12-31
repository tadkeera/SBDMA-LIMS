// Study selector for the per-study screens. A plain GET form: the page reads ?study= on the server (no browser REST calls).
import type { StbStudy } from "@/lib/w1/stb";

export default function StbStudyPicker({ lang, studies, current, path }: { lang: "ar" | "en"; studies: StbStudy[]; current: string | null; path: string }) {
  const ar = lang === "ar";
  return (
    <form method="get" action={path} style={{ display: "flex", gap: 8, alignItems: "end", marginBottom: 12 }}>
      <label style={{ display: "grid", gap: 4 }}>
        <span>{ar ? "الدراسة" : "Study"}</span>
        <select name="study" defaultValue={current ?? ""} required>
          <option value="" disabled>{ar ? "اختر دراسة" : "Choose a study"}</option>
          {studies.map((s) => (
            <option key={s.id} value={s.id}>{`${s.protocol_code ?? "—"} · ${s.batch_no ?? "—"} · ${s.status}`}</option>
          ))}
        </select>
      </label>
      <button type="submit">{ar ? "عرض" : "Show"}</button>
    </form>
  );
}
