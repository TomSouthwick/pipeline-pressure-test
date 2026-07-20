import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import {
  type BenchmarkStats,
  median,
  percentile,
  percentileBetterThan,
} from "@/lib/benchmark";
import { getDb, hasTursoConfig } from "@/db";
import { pipelineRuns } from "@/db/schema";

export const runtime = "nodejs";

/** Cache production benchmark aggregates for 5 minutes. */
export const revalidate = 300;

type BenchmarkResponse = BenchmarkStats & {
  /** Present when ?score= is supplied — % of production runs scoring strictly lower. */
  betterThan?: number | null;
};

const EMPTY: BenchmarkResponse = {
  sampleSize: 0,
  medianOverallScore: null,
  medianHygiene: null,
  medianMomentum: null,
  medianRisk: null,
  p25: null,
  p75: null,
  betterThan: null,
};

export async function GET(request: Request) {
  const scoreParam = new URL(request.url).searchParams.get("score");
  const score =
    scoreParam != null && /^\d{1,3}$/.test(scoreParam)
      ? Number(scoreParam)
      : null;
  const scoreOk = score != null && score >= 0 && score <= 100;

  if (!hasTursoConfig()) {
    return NextResponse.json(EMPTY, {
      headers: {
        "Cache-Control": "s-maxage=300, stale-while-revalidate=60",
      },
    });
  }

  try {
    const db = getDb();
    const rows = await db
      .select({
        overallScore: pipelineRuns.overallScore,
        hygieneScore: pipelineRuns.hygieneScore,
        momentumScore: pipelineRuns.momentumScore,
        riskScore: pipelineRuns.riskScore,
      })
      .from(pipelineRuns)
      .where(eq(pipelineRuns.environment, "production"));

    const overall = rows.map((r) => r.overallScore);
    const hygiene = rows.map((r) => r.hygieneScore);
    const momentum = rows.map((r) => r.momentumScore);
    const risk = rows.map((r) => r.riskScore);

    const stats: BenchmarkResponse = {
      sampleSize: rows.length,
      medianOverallScore: median(overall),
      medianHygiene: median(hygiene),
      medianMomentum: median(momentum),
      medianRisk: median(risk),
      p25: percentile(overall, 25),
      p75: percentile(overall, 75),
      betterThan: scoreOk ? percentileBetterThan(score, overall) : null,
    };

    return NextResponse.json(stats, {
      headers: {
        "Cache-Control": "s-maxage=300, stale-while-revalidate=60",
      },
    });
  } catch (e) {
    console.error("[api/benchmark] query failed", e);
    return NextResponse.json(EMPTY, { status: 200 });
  }
}
