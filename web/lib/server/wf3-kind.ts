// Maps the URL lot kind to the DB value. Only these two kinds exist (DEC-74, M08).
export function lotKind(kind: string): "REAGENT" | "STANDARD" | null {
  if (kind === "reagent") return "REAGENT";
  if (kind === "standard") return "STANDARD";
  return null;
}
