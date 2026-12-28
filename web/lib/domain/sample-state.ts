// Sample lifecycle (MBS §15.4) and the Wave 1 transition subset.
// MUST mirror public.wf_sample_transition_allowed in supabase/migrations/0015_wave1_write_path.sql.
// The database is the authority; this module is for the UI (show or hide actions) and for unit checks.

export const SAMPLE_STATES = [
  "Draft", "Submitted", "Received", "Under_Accession", "Accepted", "Rejected", "On_Hold", "Registered",
  "In_Preparation", "Assigned", "In_Testing", "Under_Technical_Review", "Under_QA_Review", "Approved",
  "CoA_Issued", "Archived", "Partially_Assigned", "OOS_Hold", "Cancelled", "Reopened",
] as const;

export type SampleState = (typeof SAMPLE_STATES)[number];

const WAVE1: Readonly<Record<string, readonly SampleState[]>> = {
  Received: ["Under_Accession", "On_Hold"],
  Under_Accession: ["Accepted", "Rejected", "On_Hold"],
  On_Hold: ["Under_Accession", "Rejected"],
  Accepted: ["Registered", "On_Hold"],
  Registered: ["On_Hold"],
};

export function canTransition(from: string, to: SampleState): boolean {
  return (WAVE1[from] ?? []).includes(to);
}

/** Permission the database requires for a move (mirrors wf_set_sample_status). */
export function permissionFor(from: string): "edit" | "review" {
  return from === "On_Hold" ? "review" : "edit";
}

/** States in which a sample is closed for movement, aliquots and handover. */
export const CLOSED_STATES: readonly string[] = ["Rejected", "Cancelled", "Archived"];
