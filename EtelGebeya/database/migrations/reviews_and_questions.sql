-- E4: review photos and product questions. Safe to run more than once.
CREATE TABLE IF NOT EXISTS `review_photos` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `review_id` INT(10) UNSIGNED NOT NULL,
  `path` VARCHAR(255) NOT NULL,
  `sort_order` TINYINT(3) UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `idx_review` (`review_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `product_questions` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `product_id` INT(10) UNSIGNED NOT NULL,
  `user_id` INT(10) UNSIGNED NOT NULL,
  `question` VARCHAR(300) NOT NULL,
  `answer` VARCHAR(500) DEFAULT NULL,
  `answered_at` DATETIME DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_product` (`product_id`),
  KEY `idx_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
