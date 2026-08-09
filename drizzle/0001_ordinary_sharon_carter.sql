CREATE TABLE `knowledge_items` (
	`id` text PRIMARY KEY NOT NULL,
	`type` text DEFAULT 'Notiz' NOT NULL,
	`title` text NOT NULL,
	`area` text DEFAULT 'Allgemein' NOT NULL,
	`content` text DEFAULT '' NOT NULL,
	`pinned` integer DEFAULT false NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_knowledge_updated` ON `knowledge_items` (`updated_at`);--> statement-breakpoint
CREATE INDEX `idx_knowledge_type` ON `knowledge_items` (`type`);--> statement-breakpoint
CREATE TABLE `projects` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`area` text NOT NULL,
	`status` text DEFAULT 'Planung' NOT NULL,
	`progress` integer DEFAULT 0 NOT NULL,
	`next_step` text DEFAULT 'Nächsten Schritt festlegen' NOT NULL,
	`due_label` text DEFAULT 'Ohne Termin' NOT NULL,
	`tone` text DEFAULT 'violet' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_projects_status_updated` ON `projects` (`status`,`updated_at`);--> statement-breakpoint
CREATE TABLE `tasks` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`project_id` text,
	`priority` text DEFAULT 'Mittel' NOT NULL,
	`group_label` text DEFAULT 'Heute' NOT NULL,
	`due_label` text DEFAULT 'Heute' NOT NULL,
	`completed` integer DEFAULT false NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_tasks_completed_group` ON `tasks` (`completed`,`group_label`);--> statement-breakpoint
PRAGMA optimize;
