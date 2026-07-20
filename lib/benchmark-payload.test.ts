import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { parseCsvText } from "./csv";
import { autoDetect, defaultLateStagesFor } from "./column-detection";
import { runDiagnostic } from "./scoring-engine";
import { DEFAULT_LATE_STAGES } from "./scoring-config";
import { inferCrm } from "./crm-detection";
import {
  buildRunPayload,
  FORBIDDEN_PAYLOAD_KEYS,
} from "./benchmark-payload";
import { runPayloadSchema } from "./benchmark";

const sampleSf = fs.readFileSync(
  path.resolve(__dirname, "../public/sample-pipeline.csv"),
  "utf8"
);
const NOW = new Date(2026, 5, 25);

function runSf(quota?: number) {
  const { headers, rows } = parseCsvText(sampleSf);
  const { mapping } = autoDetect(headers, rows);
  const lateStages = defaultLateStagesFor(rows, mapping, DEFAULT_LATE_STAGES);
  const result = runDiagnostic(
    rows,
    mapping,
    { lateStages, quota, quotaPeriod: "quarter" },
    NOW
  );
  return { result, crm: inferCrm(headers) };
}

describe("buildRunPayload", () => {
  it("builds a strict aggregate payload with no deal-level fields", () => {
    const { result, crm } = runSf(800_000);
    const payload = buildRunPayload(result, { crm });
    expect(payload).not.toBeNull();

    const keys = Object.keys(payload!);
    for (const forbidden of FORBIDDEN_PAYLOAD_KEYS) {
      expect(keys).not.toContain(forbidden);
    }

    // No string values that look like deal names from the fixture.
    const blob = JSON.stringify(payload);
    expect(blob).not.toMatch(/Northwind|Globex|Whitfield|Opportunity Name/i);
    expect(blob).not.toMatch(/\$550/);

    expect(runPayloadSchema.safeParse(payload).success).toBe(true);
    expect(payload!.deal_count).toBe(result.meta.dealsAnalyzed);
    expect(payload!.overall_score).toBe(result.score);
    expect(payload!.crm_format).toBe("salesforce");
    expect(payload!.coverage_score).not.toBeNull();
    expect(payload!.coverage_ratio_bucket).not.toBeNull();
  });

  it("rejects unexpected keys via strict schema", () => {
    const { result, crm } = runSf();
    const payload = buildRunPayload(result, { crm })!;
    const sneaky = { ...payload, deal_name: "Acme Corp", amount: 50000 };
    expect(runPayloadSchema.safeParse(sneaky).success).toBe(false);
  });

  it("skips sample runs and insufficient data", () => {
    const { result, crm } = runSf();
    expect(buildRunPayload(result, { isSample: true, crm })).toBeNull();

    const { headers, rows } = parseCsvText("Deal Name\nOnly");
    const mapping = autoDetect(headers, rows).mapping;
    const thin = runDiagnostic(rows, mapping, { lateStages: [] }, NOW);
    expect(buildRunPayload(thin)).toBeNull();
  });
});
