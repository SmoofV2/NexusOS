CREATE TABLE `counter_events` (
	`id` text PRIMARY KEY NOT NULL,
	`idempotency_key` text NOT NULL,
	`counter_id` text NOT NULL,
	`action` text NOT NULL,
	`delta` integer NOT NULL,
	`value_cents` integer NOT NULL,
	`source` text NOT NULL,
	`note` text,
	`occurred_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`counter_id`) REFERENCES `counters`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_counter_events_idempotency` ON `counter_events` (`idempotency_key`);--> statement-breakpoint
CREATE INDEX `idx_counter_events_counter_time` ON `counter_events` (`counter_id`,`occurred_at`);--> statement-breakpoint
CREATE TABLE `counters` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`unit_label` text NOT NULL,
	`currency` text NOT NULL,
	`unit_value_cents` integer NOT NULL,
	`current_count` integer DEFAULT 0 NOT NULL,
	`siri_phrase` text NOT NULL,
	`legacy_data_source_id` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TRIGGER `trg_counter_events_apply`
AFTER INSERT ON `counter_events`
BEGIN
	UPDATE `counters`
	SET `current_count` = MAX(0, `current_count` + NEW.`delta`),
		`updated_at` = CURRENT_TIMESTAMP
	WHERE `id` = NEW.`counter_id`;
END;
--> statement-breakpoint
INSERT OR IGNORE INTO `counters` (
	`id`, `name`, `unit_label`, `currency`, `unit_value_cents`, `current_count`,
	`siri_phrase`, `legacy_data_source_id`
) VALUES (
	'pfand', 'Pfand', 'Flaschen', 'PLN', 50, 17,
	'Pfand dazu', '17ca9f3c-c722-4895-afdb-1147409d691a'
);
--> statement-breakpoint
PRAGMA optimize;
