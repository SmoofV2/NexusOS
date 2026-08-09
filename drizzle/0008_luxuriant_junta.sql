CREATE TABLE `data_imports` (
	`id` text PRIMARY KEY NOT NULL,
	`filename` text NOT NULL,
	`format` text NOT NULL,
	`mode` text NOT NULL,
	`backup_id` text NOT NULL,
	`restore_id` text,
	`status` text DEFAULT 'In Arbeit' NOT NULL,
	`counts_json` text DEFAULT '{}' NOT NULL,
	`message` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`completed_at` text,
	FOREIGN KEY (`backup_id`) REFERENCES `backups`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`restore_id`) REFERENCES `backup_restores`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_data_imports_created` ON `data_imports` (`created_at`);