"use client";

import { BENCHMARK_MIN_SAMPLE } from "@/lib/benchmark";

export interface BenchmarkCompareStats {
  sampleSize: number;
  medianOverallScore: number | null;
  betterThan: number | null;
}

/**
 * Two-line comparison under the overall score.
 * Renders nothing when the production sample is below the threshold.
 */
export function BenchmarkCompare({
  stats,
}: {
  stats: BenchmarkCompareStats | null;
}) {
  if (!stats || stats.sampleSize < BENCHMARK_MIN_SAMPLE) return null;
  if (stats.medianOverallScore == null || stats.betterThan == null) return null;

  return (
    <div className="mt-3 space-y-1 text-sm text-muted leading-relaxed max-w-sm">
      <p>
        Your pipeline scores better than{" "}
        <span className="tnum text-foreground font-medium">
          {stats.betterThan}%
        </span>{" "}
        of the pipelines tested.
      </p>
      <p>
        Median score across{" "}
        <span className="tnum text-foreground font-medium">
          {stats.sampleSize}
        </span>{" "}
        pipelines tested:{" "}
        <span className="tnum text-foreground font-medium">
          {stats.medianOverallScore}
        </span>
        .
      </p>
    </div>
  );
}
