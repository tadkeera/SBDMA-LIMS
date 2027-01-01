// Server-side CoA PDF (DEC-85, DEC-86; AT-11). Built with pdf-lib (pure JS, no Chromium) and qrcode.
// Standard PDF fonts cover Latin text only, so the document is in English. Arabic labels need an embedded font (gap).
// The PDF is generated on request from the database record (no bucket yet, GAP-W4-COA-STORAGE). Bytes can differ
// between requests; the content_hash inside the document is the stable fingerprint.
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import QRCode from "qrcode";

export type CoaDoc = {
  certificate_no: string; certificate_status: string; sample_no: string | null; version_no: number;
  issued_at: string; revoked_at: string | null; content_hash: string;
};

export async function buildCoaPdf(doc: CoaDoc, verifyUrl: string): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const page = pdf.addPage([595.28, 841.89]); // A4
  const { height } = page.getSize();
  const ink = rgb(0.1, 0.1, 0.1);
  const grey = rgb(0.4, 0.4, 0.4);
  const red = rgb(0.7, 0.1, 0.1);
  let y = height - 60;

  const line = (label: string, value: string, opts: { size?: number; font?: typeof regular; color?: ReturnType<typeof rgb> } = {}) => {
    page.drawText(label, { x: 50, y, size: 10, font: bold, color: grey });
    page.drawText(value, { x: 190, y, size: opts.size ?? 10, font: opts.font ?? regular, color: opts.color ?? ink, maxWidth: 360 });
    y -= 22;
  };

  page.drawText("Certificate of Analysis", { x: 50, y, size: 22, font: bold, color: ink });
  y -= 22;
  page.drawText("SBDMA-LIMS (demo, synthetic data only, DEC-07)", { x: 50, y, size: 10, font: regular, color: grey });
  y -= 18;
  page.drawText("PROVISIONAL (DEC-36): layout and wording pending owner approval", { x: 50, y, size: 9, font: bold, color: red });
  y -= 34;

  line("Certificate no.", doc.certificate_no, { font: bold });
  line("Version", String(doc.version_no));
  line("Status", doc.certificate_status);
  line("Sample", doc.sample_no ?? "-");
  line("Issued (UTC)", doc.issued_at);
  if (doc.revoked_at) line("Revoked (UTC)", doc.revoked_at, { color: red });
  y -= 6;
  page.drawText("Content SHA-256", { x: 50, y, size: 10, font: bold, color: grey });
  y -= 16;
  page.drawText(doc.content_hash.slice(0, 32), { x: 50, y, size: 10, font: regular, color: ink });
  y -= 14;
  page.drawText(doc.content_hash.slice(32), { x: 50, y, size: 10, font: regular, color: ink });
  y -= 30;

  if (doc.certificate_status === "Revoked" || doc.revoked_at) {
    page.drawText("REVOKED", { x: 50, y, size: 28, font: bold, color: red });
    y -= 40;
  }

  const qrPng = await QRCode.toBuffer(verifyUrl, { type: "png", margin: 1, width: 180, errorCorrectionLevel: "M" });
  const qr = await pdf.embedPng(qrPng);
  page.drawImage(qr, { x: 50, y: 120, width: 140, height: 140 });
  page.drawText("Scan to verify this certificate.", { x: 205, y: 232, size: 10, font: regular, color: ink });
  page.drawText("Verification uses the key issued with the certificate.", { x: 205, y: 218, size: 9, font: regular, color: grey });

  page.drawText("Generated from the database record. Regenerated on request; see GAP-W4-COA-STORAGE.", { x: 50, y: 60, size: 8, font: regular, color: grey });
  page.drawText("Standard: STD-21 (reports and statistics). Wording not yet approved (DEC-36).", { x: 50, y: 48, size: 8, font: regular, color: grey });

  pdf.setTitle(`Certificate of Analysis ${doc.certificate_no} v${doc.version_no}`);
  pdf.setSubject("CoA (PROVISIONAL)");
  pdf.setProducer("SBDMA-LIMS");
  pdf.setCreator("SBDMA-LIMS wf4");
  const issued = new Date(doc.issued_at);
  if (!Number.isNaN(issued.getTime())) { pdf.setCreationDate(issued); pdf.setModificationDate(issued); }
  return pdf.save();
}
