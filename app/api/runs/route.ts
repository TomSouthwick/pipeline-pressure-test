import { NextResponse } from "next/server";
import { runPayloadSchema } from "@/lib/benchmark";
import { getDb, hasTursoConfig } from "@/db";
import { pipelineRuns } from "@/db/schema";
import { clientIp, hashIp, rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

const RATE_LIMIT = 10;
const RATE_WINDOW_MS = 60 * 60 * 1000; // 1 hour

function environment(): string {
  return process.env.VERCEL_ENV || process.env.NODE_ENV || "development";
}

export async function POST(request: Request) {
  if (!hasTursoConfig()) {
    return NextResponse.json(
      { error: "Benchmark storage is not configured" },
      { status: 503 }
    );
  }

  const ipHash = await hashIp(clientIp(request));
  const limit = rateLimit(ipHash, RATE_LIMIT, RATE_WINDOW_MS);
  if (!limit.ok) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = runPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const p = parsed.data;
  const id = crypto.randomUUID();
  const createdAt = Date.now();

  try {
    const db = getDb();
    await db.insert(pipelineRuns).values({
      id,
      createdAt,
      environment: environment(),
      overallScore: p.overall_score,
      hygieneScore: p.hygiene_score,
      momentumScore: p.momentum_score,
      riskScore: p.risk_score,
      coverageScore: p.coverage_score,
      dealCount: p.deal_count,
      dealCountBucket: p.deal_count_bucket,
      pctStale30d: p.pct_stale_30d,
      pctMissingNextStep: p.pct_missing_next_step,
      pctCloseDatePassed: p.pct_close_date_passed,
      pctClosingFinalWeek: p.pct_closing_final_week,
      coverageRatioBucket: p.coverage_ratio_bucket,
      topDealConcentrationPct: p.top_deal_concentration_pct,
      crmFormat: p.crm_format,
    });
  } catch (e) {
    console.error("[api/runs] insert failed", e);
    return NextResponse.json({ error: "Storage failed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true }, { status: 201 });
}
