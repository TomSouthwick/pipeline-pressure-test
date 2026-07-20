import type { DiagnosticResult } from "./types";
import type { CrmGuess } from "./crm-detection";
import { CATEGORY_MAX, CONCENTRATION } from "./scoring-config";
import { parseDate, daysBetween } from "./parse";
import {
  type RunPayload,
  type CrmFormat,
  DEAL_COUNT_BUCKETS,
  COVERAGE_RATIO_BUCKETS,
  runPayloadSchema,
} from "./benchmark";

export type { RunPayload };

/** Fields that must never appear on a submitted payload. */
export const FORBIDDEN_PAYLOAD_KEYS = [
  "dealName",
  "deal_name",
  "name",
  "amount",
  "owner",
  "account",
  "accountName",
  "closeDate",
  "close_date",
  "createdDate",
  "lastActivity",
  "nextStep",
  "next_step",
  "stage",
  "probability",
  "forecastCategory",
  "reasons",
  "primaryReason",
  "flags",
  "rows",
  "annotatedRows",
  "rankedDeals",
  "worstDeals",
  "csv",
  "headers",
  "mapping",
] as const;

function scaleCategory(score: number | null): number | null {
  if (score == null) return null;
  return Math.round((score / CATEGORY_MAX) * 100);
}

function dealCountBucket(
  n: number
): (typeof DEAL_COUNT_BUCKETS)[number] {
  if (n <= 25) return "1-25";
  if (n <= 100) return "26-100";
  if (n <= 500) return "101-500";
  return "500+";
}

function bucketCoverageRatio(
  ratio: number
): (typeof COVERAGE_RATIO_BUCKETS)[number] {
  if (ratio < 1) return "<1x";
  if (ratio < 2) return "1-2x";
  if (ratio < 3) return "2-3x";
  if (ratio < 5) return "3-5x";
  return "5x+";
}

function crmFormat(crm?: CrmGuess | null): CrmFormat {
  if (crm?.crm === "salesforce") return "salesforce";
  if (crm?.crm === "hubspot") return "hubspot";
  return "other";
}

function pct(count: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((count / total) * 100);
}

function quarterEnd(d: Date): Date {
  const month = d.getMonth();
  const qEndMonth = month - (month % 3) + 2;
  return new Date(d.getFullYear(), qEndMonth + 1, 0);
}

/**
 * Build the anonymous aggregate payload from a finished diagnostic.
 * Returns null when the run should not be submitted (samples, insufficient
 * data, or a core category could not be scored).
 */
export function buildRunPayload(
  result: DiagnosticResult,
  options: { isSample?: boolean; crm?: CrmGuess | null } = {}
): RunPayload | null {
  if (options.isSample) return null;
  if (result.meta.insufficientData || result.score == null) return null;

  const byKey = Object.fromEntries(
    result.categories.map((c) => [c.key, c])
  ) as Record<string, (typeof result.categories)[number]>;

  const hygiene = scaleCategory(byKey.hygiene?.score ?? null);
  const momentum = scaleCategory(byKey.momentum?.score ?? null);
  const risk = scaleCategory(byKey.concentration?.score ?? null);
  if (hygiene == null || momentum == null || risk == null) return null;

  const coverage = scaleCategory(byKey.coverage?.score ?? null);

  const deals = result.rankedDeals;
  const n = deals.length;
  if (n === 0) return null;

  const stale30 = deals.filter(
    (d) => d.flags.includes("stale_30") || d.flags.includes("stale_60")
  ).length;
  const missingNext = deals.filter((d) =>
    d.flags.includes("missing_next_step")
  ).length;
  const overdue = deals.filter((d) => d.flags.includes("overdue")).length;

  // Close-date bunching: share of open value closing in final 7 days of a quarter.
  const valued = deals.filter((d) => d.amount != null && d.amount > 0);
  const totalValue = valued.reduce((s, d) => s + (d.amount ?? 0), 0);
  let bunchedValue = 0;
  if (totalValue > 0) {
    for (const d of valued) {
      const close = parseDate(d.closeDate);
      if (!close) continue;
      const qEnd = quarterEnd(close);
      const daysToQEnd = daysBetween(qEnd, close);
      if (
        daysToQEnd >= 0 &&
        daysToQEnd < CONCENTRATION.bunchingWindowDays
      ) {
        bunchedValue += d.amount ?? 0;
      }
    }
  }
  const pctClosingFinalWeek =
    totalValue > 0 ? Math.round((bunchedValue / totalValue) * 100) : 0;

  let topDealConcentrationPct = 0;
  if (valued.length >= 3 && totalValue > 0) {
    const top3 = valued
      .map((d) => d.amount ?? 0)
      .sort((a, b) => b - a)
      .slice(0, 3)
      .reduce((s, v) => s + v, 0);
    topDealConcentrationPct = Math.round((top3 / totalValue) * 100);
  } else if (valued.length > 0 && totalValue > 0) {
    // Fewer than 3 valued deals: concentration is 100% of what exists.
    topDealConcentrationPct = 100;
  }

  let coverage_ratio_bucket: RunPayload["coverage_ratio_bucket"] = null;
  const quota = result.meta.quota;
  if (quota != null && quota > 0) {
    const open =
      result.meta.periodOpenValue != null
        ? result.meta.periodOpenValue
        : result.meta.totalOpenValue;
    coverage_ratio_bucket = bucketCoverageRatio(open / quota);
  }

  const payload: RunPayload = {
    overall_score: result.score,
    hygiene_score: hygiene,
    momentum_score: momentum,
    risk_score: risk,
    coverage_score: coverage,
    deal_count: result.meta.dealsAnalyzed,
    deal_count_bucket: dealCountBucket(result.meta.dealsAnalyzed),
    pct_stale_30d: pct(stale30, n),
    pct_missing_next_step: pct(missingNext, n),
    pct_close_date_passed: pct(overdue, n),
    pct_closing_final_week: pctClosingFinalWeek,
    coverage_ratio_bucket,
    top_deal_concentration_pct: topDealConcentrationPct,
    crm_format: crmFormat(options.crm),
  };

  // Belt-and-suspenders: re-parse through the strict schema before returning.
  return runPayloadSchema.parse(payload);
}

/**
 * Fire-and-forget POST. Never throws into the UI — failures are swallowed.
 */
export function submitRunPayload(payload: RunPayload): void {
  try {
    void fetch("/api/runs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {
      /* ignore */
    });
  } catch {
    /* ignore */
  }
}
