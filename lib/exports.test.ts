import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { parseCsvText, annotatedToCsv } from "./csv";
import { autoDetect, defaultLateStagesFor } from "./column-detection";
import { runDiagnostic } from "./scoring-engine";
import { DEFAULT_LATE_STAGES } from "./scoring-config";
import { buildPdfDoc } from "./pdf";

const sampleSf = fs.readFileSync(
  path.resolve(__dirname, "../public/sample-pipeline.csv"),
  "utf8"
);
const NOW = new Date(2026, 5, 25);

function runSample() {
  const { headers, rows } = parseCsvText(sampleSf);
  const { mapping } = autoDetect(headers, rows);
  const lateStages = defaultLateStagesFor(rows, mapping, DEFAULT_LATE_STAGES);
  const result = runDiagnostic(rows, mapping, { lateStages }, NOW);
  return { headers, result };
}

describe("exports", () => {
  it("annotated CSV includes risk annotation columns (E1)", () => {
    const { headers, result } = runSample();
    const csv = annotatedToCsv(headers, result.annotatedRows);
    expect(csv).toContain("_RiskScore");
    expect(csv).toContain("_Flags");
    expect(csv).toContain("_Reasons");
    expect(csv.split("\n").length).toBeGreaterThan(result.annotatedRows.length);
  });

  it("PDF is two pages with score path (E2/E3)", () => {
    const { result } = runSample();
    const doc = buildPdfDoc(result);
    expect(doc.getNumberOfPages()).toBe(2);
    // Page content is drawn; ensure we didn't early-return the insufficient path.
    expect(result.meta.insufficientData).toBe(false);
    expect(result.score).not.toBeNull();
  });

  it("insufficient-data PDF is a safe single-page fallback (E4)", () => {
    const { headers, rows } = parseCsvText("Deal Name\nOnly Deal");
    const mapping = autoDetect(headers, rows).mapping;
    const result = runDiagnostic(rows, mapping, { lateStages: [] }, NOW);
    expect(result.meta.insufficientData).toBe(true);
    expect(result.score).toBeNull();
    const doc = buildPdfDoc(result);
    expect(doc.getNumberOfPages()).toBe(1);
  });
});
