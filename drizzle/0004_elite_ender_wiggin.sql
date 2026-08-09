CREATE TABLE `review_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text DEFAULT 'Weekly' NOT NULL,
	`period_key` text NOT NULL,
	`status` text DEFAULT 'In Arbeit' NOT NULL,
	`completed_steps_json` text DEFAULT '[]' NOT NULL,
	`bottleneck` text DEFAULT '' NOT NULL,
	`goals_json` text DEFAULT '["","",""]' NOT NULL,
	`next_action` text DEFAULT '' NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	`completed_at` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_review_sessions_kind_period` ON `review_sessions` (`kind`,`period_key`);--> statement-breakpoint
CREATE INDEX `idx_review_sessions_updated` ON `review_sessions` (`updated_at`);--> statement-breakpoint
PRAGMA optimize;
