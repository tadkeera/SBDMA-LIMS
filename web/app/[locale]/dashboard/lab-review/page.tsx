import { localePath } from "@/lib/paths";
import { redirect } from "next/navigation";
import { getLang } from "@/lib/lang";
import { getSessionUser } from "@/lib/session";
import { LAB_ITEMS } from "@/lib/lab-review";

export default async function LabReviewPage() {
  const user = await getSessionUser();
  if (!user) redirect(await localePath("/auth/login"));
  const lang = await getLang();
  const ar = lang === "ar";
  const L = (x: { ar: string; en: string }) => (ar ? x.ar : x.en);
  return (
    <>
      <div>
        <h1>{ar ? "مراجعة المختبر (بانتظار الرد)" : "Lab review (awaiting reply)"}</h1>
        <p className="muted">
          {ar
            ? "هذه البنود تنتظر ردّ مدير المختبر. الحالة في كل الأحوال: بانتظار المختبر. المقترحات المعروضة ليست إجابات من المختبر."
            : "These items await the lab director's reply. Status for every item: pending lab. Proposals shown are not lab answers."}
        </p>
      </div>
      <section className="card">
        <table>
          <thead>
            <tr>
              <th style={{ width: "8%" }}>{ar ? "البند" : "Item"}</th>
              <th>{ar ? "السؤال" : "Question"}</th>
              <th style={{ width: "20%" }}>{ar ? "المرجع" : "Reference"}</th>
              <th style={{ width: "16%" }}>{ar ? "الحالة" : "Status"}</th>
            </tr>
          </thead>
          <tbody>
            {LAB_ITEMS.map((it) => (
              <tr key={it.id}>
                <td>{it.id}</td>
                <td>
                  {L(it.title)}
                  {it.demo ? <div className="muted">{ar ? "في النسخة التجريبية: " : "In the Demo: "}{L(it.demo)}</div> : null}
                </td>
                <td>{it.where}</td>
                <td><strong>{ar ? "بانتظار المختبر" : "Pending lab"}</strong></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
