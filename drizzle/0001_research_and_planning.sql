-- Active Manus storage only. Adopt existing research counters without resetting them.
-- IF NOT EXISTS also permits resuming after MySQL's implicit DDL commits.
CREATE TABLE IF NOT EXISTS `planning_workspaces` (
	`userId` int NOT NULL,
	`revision` int NOT NULL DEFAULT 0,
	`items` json NOT NULL,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `planning_workspaces_userId` PRIMARY KEY(`userId`)
) ENGINE=InnoDB;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `careops_research_budgets` (
	`bucketId` varchar(96) NOT NULL,
	`attempts` int NOT NULL DEFAULT 0,
	`leases` json NOT NULL,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `careops_research_budgets_bucketId` PRIMARY KEY(`bucketId`)
) ENGINE=InnoDB;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `research_receipts` (
	`id` varchar(96) NOT NULL,
	`userId` int NOT NULL,
	`answer` json NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `research_receipts_id` PRIMARY KEY(`id`),
	INDEX `research_receipts_user_created_idx` (`userId`,`createdAt`)
) ENGINE=InnoDB;
