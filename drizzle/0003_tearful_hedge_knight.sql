CREATE TABLE `counter_sync_state` (
	`counter_id` text PRIMARY KEY NOT NULL,
	`source_of_truth` text DEFAULT 'Data Jar' NOT NULL,
	`transport` text DEFAULT 'Notion Pfand Log' NOT NULL,
	`external_id` text,
	`external_count` integer,
	`external_created_at` text,
	`status` text DEFAULT 'Wartet' NOT NULL,
	`message` text DEFAULT 'Noch kein Abgleich durchgeführt.' NOT NULL,
	`last_attempt_at` text,
	`last_success_at` text,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`counter_id`) REFERENCES `counters`(`id`) ON UPDATE no action ON DELETE no action
);--> statement-breakpoint
PRAGMA optimize;
