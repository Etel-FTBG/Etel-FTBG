-- E5: what a shop chooses to show. Safe to run more than once.
CREATE TABLE IF NOT EXISTS `shop_profile` (
  `seller_id` INT(10) UNSIGNED NOT NULL,
  `public_phone` VARCHAR(30) NOT NULL DEFAULT '',
  `show_map` TINYINT(1) NOT NULL DEFAULT 0,
  `opens` VARCHAR(5) NOT NULL DEFAULT '',
  `closes` VARCHAR(5) NOT NULL DEFAULT '',
  PRIMARY KEY (`seller_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
