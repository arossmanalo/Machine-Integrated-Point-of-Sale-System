ALTER TABLE `machine_unlocks` ADD `run_started_at` integer;--> statement-breakpoint
ALTER TABLE `machine_unlocks` ADD `run_ended_at` integer;--> statement-breakpoint
ALTER TABLE `machine_unlocks` ADD `checked_at` integer;--> statement-breakpoint
ALTER TABLE `machine_unlocks` ADD `checked_by_name` text;--> statement-breakpoint
ALTER TABLE `machines` ADD `run_log_id` integer;