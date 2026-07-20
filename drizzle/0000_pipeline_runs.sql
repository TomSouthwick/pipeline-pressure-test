-- Anonymous aggregate runs. No deal-level fields.
CREATE TABLE IF NOT EXISTS `pipeline_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`environment` text NOT NULL,
	`overall_score` integer NOT NULL,
	`hygiene_score` integer NOT NULL,
	`momentum_score` integer NOT NULL,
	`risk_score` integer NOT NULL,
	`coverage_score` integer,
	`deal_count` integer NOT NULL,
	`deal_count_bucket` text NOT NULL,
	`pct_stale_30d` integer NOT NULL,
	`pct_missing_next_step` integer NOT NULL,
	`pct_close_date_passed` integer NOT NULL,
	`pct_closing_final_week` integer NOT NULL,
	`coverage_ratio_bucket` text,
	`top_deal_concentration_pct` integer NOT NULL,
	`crm_format` text NOT NULL
);
