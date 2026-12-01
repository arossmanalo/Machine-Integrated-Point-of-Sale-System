CREATE TABLE `cloud_outbox` (
	`table_name` text NOT NULL,
	`row_key` text NOT NULL,
	`version` integer NOT NULL,
	PRIMARY KEY(`table_name`, `row_key`)
);
--> statement-breakpoint
CREATE INDEX `cloud_outbox_version` ON `cloud_outbox` (`version`);