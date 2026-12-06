-- Admin notification centre: one read mark per staff member and item, and a 5 minute cache of the System health problems.
-- Additive and idempotent. The server also creates both tables on first use (lib/admin_notifications.php).
CREATE TABLE IF NOT EXISTS `admin_notif_reads` (
  `user_id` INT(11) NOT NULL,
  `item_key` VARCHAR(80) NOT NULL,
  `read_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`, `item_key`),
  KEY `idx_notif_read_at` (`read_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `admin_notif_cache` (
  `k` VARCHAR(30) NOT NULL,
  `v` MEDIUMTEXT NULL,
  `at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`k`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
