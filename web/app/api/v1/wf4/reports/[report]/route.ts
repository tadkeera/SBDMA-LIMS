// GET /api/v1/wf4/reports/{report}: the ten M14 report reads (AT-M14, BR-15). Role scope is enforced by the DB (wf_report_*).
// Names: sample-intake, sample-status, tat, oos, qc, productivity, instrument-utilization, reagent-consumption, stability, coa.
// ?format=json (default) or ?format=csv. The CSV carries the STD-21 header and the PROVISIONAL tag (DEC-36).
// Every response has "provisional": true. PDF and XLSX are deferred (GAP-W4-RPT-PDF-XLSX).
import { fail, ok, prepareRead } from "@/lib/server/api";
import { reportCsv, wf4Error } from "@/lib/server/wf4";

type Ctx = { params: Promise<{ report: string }> };
const REPORTS: Record<string, string> = {
  "sample-intake": "wf_report_sample_intake",
  "sample-status": "wf_report_sample_status",
  "tat": "wf_report_tat",
  "oos": "wf_report_oos",
  "qc": "wf_report_qc",
  "productivity": "wf_report_productivity",
  "instrument-utilization": "wf_report_instrument_utilization",
  "reagent-consumption": "wf_report_reagent_consumption",
  "stability": "wf_report_stability",
  "coa": "wf_report_coa",
};

export async function GET(req: Request, ctx: Ctx) {
  const { report } = await ctx.params;
  const p = await prepareRead(req);
  if (p.early) return p.early;
  const fn = REPORTS[report];
  if (!fn) return fail(404, "NOT_FOUND", "Unknown report.", p.corr);
  const format = new URL(req.url).searchParams.get("format") ?? "json";
  if (format !== "json" && format !== "csv") return fail(422, "VALIDATION", "format: json or csv", p.corr);

  const { data, error } = await p.client.rpc(fn, {});
  if (error) return wf4Error(error, p.corr);
  const d = data as { report: string; provisional: boolean; note?: string; rows: Record<string, unknown>[] };
  if (format === "csv") {
    const generatedAt = new Date().toISOString();
    return new Response(reportCsv(d.report, d.rows ?? [], d.note, generatedAt), {
      status: 200,
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="${report}-PROVISIONAL.csv"`,
        "cache-control": "no-store",
        "x-correlation-id": p.corr,
      },
    });
  }
  return ok(d, p.corr);
}
