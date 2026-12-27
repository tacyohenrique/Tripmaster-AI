CREATE TABLE `daily_usage` (
	`day` varchar(10) NOT NULL,
	`userId` int NOT NULL,
	`total` int NOT NULL DEFAULT 0,
	CONSTRAINT `daily_usage_day_userId_pk` PRIMARY KEY(`day`,`userId`)
);
