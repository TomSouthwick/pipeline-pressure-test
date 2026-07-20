import { z } from "zod";

/** Hide comparison UI until we have at least this many production runs. */
export const BENCHMARK_MIN_SAMPLE = 25;

export const DEAL_COUNT_BUCKETS = ["1-25", "26-100", "101-500", "500+"] as const;
export const COVERAGE_RATIO_BUCKETS = [
  "<1x",
  "1-2x",
  "2-3x",
  "3-5x",
  "5x+",
] as const;
export const CRM_FORMATS = ["salesforce", "hubspot", "other"] as const;
export type CrmFormat = (typeof CRM_FORMATS)[number];

const score0to100 = z.number().int().min(0).max(100);
const pct0to100 = z.number().int().min(0).max(100);

/**
 * Strict client→server payload. Unexpected keys are rejected so a refactor
 * cannot accidentally leak deal-level fields.
 */
export const runPayloadSchema = z
  .object({
    overall_score: score0to100,
    hygiene_score: score0to100,
    momentum_score: score0to100,
    risk_score: score0to100,
    coverage_score: score0to100.nullable(),
    deal_count: z.number().int().min(1).max(100_000),
    deal_count_bucket: z.enum(DEAL_COUNT_BUCKETS),
    pct_stale_30d: pct0to100,
    pct_missing_next_step: pct0to100,
    pct_close_date_passed: pct0to100,
    pct_closing_final_week: pct0to100,
    coverage_ratio_bucket: z.enum(COVERAGE_RATIO_BUCKETS).nullable(),
    top_deal_concentration_pct: pct0to100,
    crm_format: z.enum(CRM_FORMATS),
  })
  .strict();

export type RunPayload = z.infer<typeof runPayloadSchema>;

export interface BenchmarkStats {
  sampleSize: number;
  medianOverallScore: number | null;
  medianHygiene: number | null;
  medianMomentum: number | null;
  medianRisk: number | null;
  p25: number | null;
  p75: number | null;
}

/** Fraction of scores strictly below `score`, as a 0–100 integer. */
export function percentileBetterThan(
  score: number,
  scores: number[]
): number | null {
  if (scores.length === 0) return null;
  const below = scores.filter((s) => s < score).length;
  return Math.round((below / scores.length) * 100);
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return Math.round((sorted[mid - 1] + sorted[mid]) / 2);
  }
  return sorted[mid];
}

/** Inclusive percentile (0–100) via nearest-rank. */
export function percentile(values: number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, Math.min(sorted.length - 1, rank))];
}
