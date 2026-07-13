CREATE TABLE `rooms` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`code` text NOT NULL,
	`status` text DEFAULT 'waiting' NOT NULL,
	`host_name` text NOT NULL,
	`guest_name` text,
	`host_token_hash` text NOT NULL,
	`guest_token_hash` text,
	`host_deck` text NOT NULL,
	`guest_deck` text,
	`match_state` text,
	`version` integer DEFAULT 1 NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `rooms_code_unique` ON `rooms` (`code`);--> statement-breakpoint
CREATE INDEX `rooms_status_updated_idx` ON `rooms` (`status`,`updated_at`);