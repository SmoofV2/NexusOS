CREATE TABLE `automation_events` (
	`id` text PRIMARY KEY NOT NULL,
	`rule_id` text,
	`status` text DEFAULT 'Hinweis' NOT NULL,
	`title` text NOT NULL,
	`detail` text DEFAULT '' NOT NULL,
	`source` text DEFAULT 'NEXUS' NOT NULL,
	`occurred_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`rule_id`) REFERENCES `automation_rules`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_automation_events_time` ON `automation_events` (`occurred_at`);--> statement-breakpoint
CREATE INDEX `idx_automation_events_rule_time` ON `automation_events` (`rule_id`,`occurred_at`);--> statement-breakpoint
CREATE TABLE `automation_rules` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`trigger_key` text NOT NULL,
	`trigger_label` text NOT NULL,
	`action_key` text NOT NULL,
	`action_label` text NOT NULL,
	`source` text DEFAULT 'NEXUS' NOT NULL,
	`mode` text DEFAULT 'Vorbereitet' NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`enabled` integer DEFAULT false NOT NULL,
	`run_count` integer DEFAULT 0 NOT NULL,
	`last_run_at` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_automation_rules_enabled_updated` ON `automation_rules` (`enabled`,`updated_at`);