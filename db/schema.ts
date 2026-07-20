import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

/**
 * Anonymous aggregate of one diagnostic run.
 * Never contains deal names, amounts, owners, or other row-level fields.
 */
export const pipelineRuns = sqliteTable("pipeline_runs", {
  id: text("id").primaryKey(),
  createdAt: integer("created_at", { mode: "number" }).notNull(),
  environment: text("environment").notNull(),
  overallScore: integer("overall_score").notNull(),
  hygieneScore: integer("hygiene_score").notNull(),
  momentumScore: integer("momentum_score").notNull(),
  riskScore: integer("risk_score").notNull(),
  coverageScore: integer("coverage_score"),
  dealCount: integer("deal_count").notNull(),
  dealCountBucket: text("deal_count_bucket").notNull(),
  pctStale30d: integer("pct_stale_30d").notNull(),
  pctMissingNextStep: integer("pct_missing_next_step").notNull(),
  pctCloseDatePassed: integer("pct_close_date_passed").notNull(),
  pctClosingFinalWeek: integer("pct_closing_final_week").notNull(),
  coverageRatioBucket: text("coverage_ratio_bucket"),
  topDealConcentrationPct: integer("top_deal_concentration_pct").notNull(),
  crmFormat: text("crm_format").notNull(),
});

export type PipelineRun = typeof pipelineRuns.$inferSelect;
export type NewPipelineRun = typeof pipelineRuns.$inferInsert;
