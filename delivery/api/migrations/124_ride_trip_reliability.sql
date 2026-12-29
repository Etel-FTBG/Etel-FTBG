-- Trip reliability. Additive and idempotent. The server also adds these columns on first use (lib/ride_still.php).
ALTER TABLE `rides` ADD COLUMN IF NOT EXISTS `still_asked_at` DATETIME NULL;
ALTER TABLE `rides` ADD COLUMN IF NOT EXISTS `still_quiet_until` DATETIME NULL;
ALTER TABLE `rides` ADD COLUMN IF NOT EXISTS `last_fix_at` DATETIME NULL;
ALTER TABLE `rides` ADD COLUMN IF NOT EXISTS `gap_km` DECIMAL(10,3) NOT NULL DEFAULT 0;
