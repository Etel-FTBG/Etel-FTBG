-- Etel Gebeya database. Columns copied from the live database (read-only check, Dec 2026).
-- Safe to run twice: every statement is IF NOT EXISTS. It never changes a table that already exists.
-- Do not add semicolons or apostrophes to comments.

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `addresses` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT(10) UNSIGNED NOT NULL,
  `label` VARCHAR(60) DEFAULT NULL,
  `full_name` VARCHAR(120) NOT NULL,
  `phone` VARCHAR(32) NOT NULL,
  `region` VARCHAR(80) NOT NULL,
  `city` VARCHAR(80) NOT NULL,
  `subcity` VARCHAR(80) DEFAULT NULL,
  `woreda` VARCHAR(40) DEFAULT NULL,
  `street` VARCHAR(255) DEFAULT NULL,
  `is_default` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_user` (`user_id`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `admins` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(160) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('super_admin','finance','support','content','moderator') NOT NULL DEFAULT 'support',
  `permissions` LONGTEXT DEFAULT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `last_login_at` DATETIME DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `email` (`email`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `audit_log` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `admin_id` INT(10) UNSIGNED DEFAULT NULL,
  `user_id` INT(10) UNSIGNED DEFAULT NULL,
  `action` VARCHAR(100) NOT NULL,
  `target_type` VARCHAR(60) DEFAULT NULL,
  `target_id` INT(10) UNSIGNED DEFAULT NULL,
  `detail` TEXT DEFAULT NULL,
  `ip_address` VARCHAR(45) DEFAULT NULL,
  `user_agent` VARCHAR(255) DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_action` (`action`),
  KEY `idx_admin` (`admin_id`),
  KEY `idx_target` (`target_type`,`target_id`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `audit_settings` (
  `id` INT(11) NOT NULL DEFAULT 1,
  `gemini_key` VARCHAR(255) NOT NULL DEFAULT '',
  `openrouter_key` VARCHAR(255) NOT NULL DEFAULT '',
  `openrouter_model` VARCHAR(120) NOT NULL DEFAULT 'anthropic/claude-3.5-sonnet',
  `default_provider` VARCHAR(20) NOT NULL DEFAULT 'gemini',
  `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `catalog_item_imports` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `catalog_item_id` INT(10) UNSIGNED NOT NULL,
  `seller_id` INT(10) UNSIGNED NOT NULL,
  `product_id` INT(10) UNSIGNED NOT NULL,
  `imported_at` DATETIME NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_seller` (`seller_id`),
  UNIQUE KEY `uq_item_seller` (`catalog_item_id`,`seller_id`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `catalog_items` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `supplier_id` INT(10) UNSIGNED NOT NULL,
  `category_id` INT(10) UNSIGNED DEFAULT NULL,
  `name_en` VARCHAR(255) NOT NULL,
  `name_am` VARCHAR(255) DEFAULT NULL,
  `description_en` TEXT DEFAULT NULL,
  `sku` VARCHAR(120) DEFAULT NULL,
  `cost_price` DECIMAL(12,2) NOT NULL,
  `suggested_markup_pct` DECIMAL(5,2) NOT NULL DEFAULT 30.00,
  `image_url` VARCHAR(500) DEFAULT NULL,
  `gallery_urls` TEXT DEFAULT NULL,
  `dropship_lead_days_min` SMALLINT(5) UNSIGNED DEFAULT NULL,
  `dropship_lead_days_max` SMALLINT(5) UNSIGNED DEFAULT NULL,
  `status` VARCHAR(20) NOT NULL DEFAULT 'active',
  `created_at` DATETIME NOT NULL,
  `updated_at` DATETIME NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_status` (`status`),
  KEY `idx_supplier` (`supplier_id`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `categories` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `name_en` VARCHAR(100) NOT NULL,
  `name_am` VARCHAR(100) NOT NULL,
  `slug` VARCHAR(100) NOT NULL,
  `icon` VARCHAR(10) NOT NULL DEFAULT '?',
  `commission_pct` DECIMAL(5,2) NOT NULL DEFAULT 15.00,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `sort_order` INT(10) UNSIGNED NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `parent_id` INT(11) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `slug` (`slug`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `coupons` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `code` VARCHAR(30) NOT NULL,
  `type` ENUM('percent','fixed','free_delivery') NOT NULL DEFAULT 'percent',
  `value` DECIMAL(10,2) NOT NULL,
  `min_order` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  `max_discount` DECIMAL(10,2) DEFAULT NULL,
  `total_uses` INT(10) UNSIGNED NOT NULL DEFAULT 0,
  `max_uses` INT(10) UNSIGNED DEFAULT NULL,
  `per_user_limit` INT(10) UNSIGNED NOT NULL DEFAULT 1,
  `category_id` INT(10) UNSIGNED DEFAULT NULL,
  `seller_id` INT(10) UNSIGNED DEFAULT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `starts_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `expires_at` DATETIME DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `couriers` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(120) NOT NULL,
  `phone` VARCHAR(20) NOT NULL,
  `zone` VARCHAR(80) NOT NULL DEFAULT 'Hawassa',
  `vehicle_type` ENUM('motorcycle','bicycle','car','foot') NOT NULL DEFAULT 'motorcycle',
  `status` ENUM('available','on_route','offline','suspended') NOT NULL DEFAULT 'available',
  `avg_rating` DECIMAL(3,2) NOT NULL DEFAULT 0.00,
  `total_deliveries` INT(10) UNSIGNED NOT NULL DEFAULT 0,
  `lat` DECIMAL(10,7) DEFAULT NULL,
  `lng` DECIMAL(10,7) DEFAULT NULL,
  `last_seen_at` DATETIME DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `phone` (`phone`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `disputes` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `dispute_ref` VARCHAR(15) NOT NULL,
  `order_id` INT(10) UNSIGNED NOT NULL,
  `user_id` INT(10) UNSIGNED NOT NULL,
  `seller_id` INT(10) UNSIGNED NOT NULL,
  `issue_type` ENUM('not_delivered','not_as_described','defective','wrong_item','other') NOT NULL,
  `description` TEXT NOT NULL,
  `evidence_urls` LONGTEXT DEFAULT NULL,
  `amount` DECIMAL(12,2) NOT NULL,
  `resolution` ENUM('refund_buyer','no_refund','partial_refund','pending') NOT NULL DEFAULT 'pending',
  `resolved_by` INT(10) UNSIGNED DEFAULT NULL,
  `resolution_note` TEXT DEFAULT NULL,
  `status` ENUM('open','under_review','resolved','closed') NOT NULL DEFAULT 'open',
  `opened_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `resolved_at` DATETIME DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `dispute_ref` (`dispute_ref`),
  KEY `order_id` (`order_id`),
  KEY `resolved_by` (`resolved_by`),
  KEY `seller_id` (`seller_id`),
  KEY `user_id` (`user_id`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `gebeya_admin_sessions` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `admin_id` INT(11) NOT NULL,
  `token` VARCHAR(64) NOT NULL,
  `expires_at` DATETIME NOT NULL,
  `created_at` DATETIME NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_gebeya_session_admin` (`admin_id`),
  UNIQUE KEY `uq_gebeya_session_token` (`token`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `gebeya_admins` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `full_name` VARCHAR(150) NOT NULL,
  `phone` VARCHAR(20) NOT NULL,
  `password_hash` VARCHAR(255) DEFAULT NULL,
  `etel_id` VARCHAR(50) DEFAULT NULL,
  `role` VARCHAR(100) NOT NULL DEFAULT 'admin',
  `created_at` DATETIME NOT NULL,
  `is_etelgroup_managed` TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_gebeya_admin_phone` (`phone`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `gebeya_notif_reads` (
  `admin_id` INT(11) NOT NULL,
  `item_key` VARCHAR(40) NOT NULL,
  `seen_count` INT(11) NOT NULL DEFAULT 0,
  `read_at` DATETIME NOT NULL,
  PRIMARY KEY (`admin_id`,`item_key`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `gebeya_push_keys` (
  `id` INT(11) NOT NULL,
  `pem` TEXT NOT NULL,
  `public_key` VARCHAR(200) NOT NULL,
  `created_at` DATETIME NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `gebeya_push_sent` (
  `admin_id` INT(11) NOT NULL,
  `item_key` VARCHAR(80) NOT NULL,
  `sent_at` DATETIME NOT NULL,
  PRIMARY KEY (`admin_id`,`item_key`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `gebeya_push_subs` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `admin_id` INT(11) NOT NULL,
  `hash` VARCHAR(40) NOT NULL,
  `endpoint` VARCHAR(700) NOT NULL,
  `ak_hash` VARCHAR(64) NOT NULL,
  `created_at` DATETIME NOT NULL,
  `last_ok` DATETIME DEFAULT NULL,
  `fails` INT(11) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `gebeya_role_permissions` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `role_name` VARCHAR(100) NOT NULL,
  `capabilities` TEXT NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_gebeya_role_name` (`role_name`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `gebeya_staff_audit` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `admin_id` INT(11) DEFAULT NULL,
  `action` VARCHAR(60) NOT NULL,
  `detail` VARCHAR(255) NOT NULL DEFAULT '',
  `created_at` DATETIME NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `gebeya_staff_demo` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `admin_id` INT(11) NOT NULL,
  `demo_key` VARCHAR(40) NOT NULL,
  `role_name` VARCHAR(100) NOT NULL,
  `created_at` DATETIME NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `login_attempts` (
  `id` BIGINT(20) UNSIGNED NOT NULL AUTO_INCREMENT,
  `email` VARCHAR(190) NOT NULL,
  `ip` VARCHAR(64) NOT NULL,
  `success` TINYINT(1) NOT NULL DEFAULT 0,
  `attempted_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_email_time` (`email`,`attempted_at`),
  KEY `idx_ip_time` (`ip`,`attempted_at`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `notifications` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT(10) UNSIGNED DEFAULT NULL,
  `type` ENUM('order_update','payment','promo','system','review','dispute','payout') NOT NULL,
  `title_en` VARCHAR(200) NOT NULL,
  `title_am` VARCHAR(200) NOT NULL DEFAULT '',
  `body_en` TEXT DEFAULT NULL,
  `body_am` TEXT DEFAULT NULL,
  `icon` VARCHAR(10) NULL DEFAULT '?',
  `link` VARCHAR(255) DEFAULT NULL,
  `is_read` TINYINT(1) NOT NULL DEFAULT 0,
  `sent_via` SET('app','sms','email') NOT NULL DEFAULT 'app',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_read` (`is_read`),
  KEY `idx_type` (`type`),
  KEY `idx_user` (`user_id`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `order_items` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `order_id` INT(10) UNSIGNED NOT NULL,
  `product_id` INT(10) UNSIGNED NOT NULL,
  `seller_id` INT(10) UNSIGNED NOT NULL,
  `variant_name` VARCHAR(200) DEFAULT NULL,
  `product_name` VARCHAR(255) NOT NULL,
  `product_image` VARCHAR(255) DEFAULT NULL,
  `unit_price` DECIMAL(12,2) NOT NULL,
  `quantity` INT(10) UNSIGNED NOT NULL DEFAULT 1,
  `total_price` DECIMAL(12,2) NOT NULL,
  `platform_fee` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  `seller_payout` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `status` ENUM('pending','confirmed','shipped','delivered','cancelled','returned') NOT NULL DEFAULT 'pending',
  `review_id` INT(10) UNSIGNED DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `delivered_at` DATETIME DEFAULT NULL,
  `escrow_status` VARCHAR(20) NOT NULL DEFAULT 'held',
  `customer_confirmed_at` DATETIME DEFAULT NULL,
  `payout_tx_ref` VARCHAR(60) DEFAULT NULL,
  `tracking_number` VARCHAR(60) DEFAULT NULL,
  `courier_id` INT(10) UNSIGNED DEFAULT NULL,
  `is_dropship` TINYINT(1) NOT NULL DEFAULT 0,
  `supplier_id` INT(10) UNSIGNED DEFAULT NULL,
  `forwarded_at` DATETIME DEFAULT NULL,
  `forwarded_by` INT(10) UNSIGNED DEFAULT NULL,
  `forward_method` VARCHAR(20) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_order` (`order_id`),
  KEY `idx_seller` (`seller_id`),
  KEY `product_id` (`product_id`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `order_seller_escrow` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `order_id` INT(10) UNSIGNED NOT NULL,
  `seller_id` INT(10) UNSIGNED NOT NULL,
  `tx_ref` VARCHAR(60) NOT NULL,
  `amount` DECIMAL(12,2) NOT NULL,
  `status` VARCHAR(20) NOT NULL DEFAULT 'held',
  `created_at` DATETIME NOT NULL,
  `released_at` DATETIME DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_order` (`order_id`),
  KEY `idx_seller` (`seller_id`),
  UNIQUE KEY `uk_tx_ref` (`tx_ref`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `order_status_log` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `order_id` INT(10) UNSIGNED NOT NULL,
  `status` VARCHAR(40) NOT NULL,
  `note` VARCHAR(255) DEFAULT NULL,
  `by_user_id` INT(10) UNSIGNED DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_order` (`order_id`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `order_vendors` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `order_id` INT(10) UNSIGNED NOT NULL,
  `vendor_id` INT(10) UNSIGNED NOT NULL,
  `subtotal` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `shipping_fee` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `commission_pct` DECIMAL(5,2) NOT NULL DEFAULT 10.00,
  `commission_amt` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `vendor_earnings` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `status` ENUM('pending','processing','shipped','delivered','cancelled','returned') NOT NULL DEFAULT 'pending',
  `courier_id` INT(10) UNSIGNED DEFAULT NULL,
  `tracking_code` VARCHAR(64) DEFAULT NULL,
  `delivered_at` DATETIME DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_courier` (`courier_id`),
  KEY `idx_order` (`order_id`),
  KEY `idx_status` (`status`),
  KEY `idx_vendor` (`vendor_id`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `orders` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `order_ref` VARCHAR(20) NOT NULL,
  `user_id` INT(10) UNSIGNED NOT NULL,
  `delivery_name` VARCHAR(150) NOT NULL,
  `delivery_phone` VARCHAR(20) NOT NULL,
  `delivery_city` VARCHAR(60) NOT NULL,
  `delivery_address` VARCHAR(255) NOT NULL,
  `delivery_notes` TEXT DEFAULT NULL,
  `subtotal` DECIMAL(12,2) NOT NULL,
  `delivery_fee` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  `discount_amount` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  `total_amount` DECIMAL(12,2) NOT NULL,
  `platform_fee` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  `payment_method` ENUM('etel_pay','telebirr','cbe_birr','amole','bank_transfer','cash') NOT NULL,
  `payment_status` ENUM('pending','paid','failed','refunded','partial_refund') NOT NULL DEFAULT 'pending',
  `payment_ref` VARCHAR(100) DEFAULT NULL,
  `paid_at` DATETIME DEFAULT NULL,
  `coupon_code` VARCHAR(30) DEFAULT NULL,
  `coupon_discount` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  `delivery_type` ENUM('standard','same_day','express','pickup') NOT NULL DEFAULT 'standard',
  `estimated_delivery` DATE DEFAULT NULL,
  `status` ENUM('new','confirmed','processing','packed','shipped','out_for_delivery','delivered','cancelled','returned','disputed') NOT NULL DEFAULT 'new',
  `tracking_number` VARCHAR(60) DEFAULT NULL,
  `courier_id` INT(10) UNSIGNED DEFAULT NULL,
  `cashback_points` INT(10) UNSIGNED NOT NULL DEFAULT 0,
  `confirmed_at` DATETIME DEFAULT NULL,
  `shipped_at` DATETIME DEFAULT NULL,
  `delivered_at` DATETIME DEFAULT NULL,
  `cancelled_at` DATETIME DEFAULT NULL,
  `cancel_reason` VARCHAR(255) DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `refund_tx_ref` VARCHAR(60) DEFAULT NULL,
  `delivery_lat` DECIMAL(10,7) DEFAULT NULL,
  `delivery_lng` DECIMAL(10,7) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `order_ref` (`order_ref`),
  KEY `idx_created` (`created_at`),
  KEY `idx_date_range` (`created_at`,`status`),
  KEY `idx_order_ref` (`order_ref`),
  KEY `idx_payment` (`payment_status`),
  KEY `idx_status` (`status`),
  KEY `idx_user` (`user_id`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `payments` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `order_id` INT(10) UNSIGNED NOT NULL,
  `method` ENUM('cod','telebirr','cbe','chapa','bank_transfer') NOT NULL,
  `status` ENUM('initiated','pending','paid','failed','refunded') NOT NULL DEFAULT 'initiated',
  `amount` DECIMAL(12,2) NOT NULL,
  `currency` VARCHAR(3) NOT NULL DEFAULT 'ETB',
  `txn_ref` VARCHAR(120) DEFAULT NULL,
  `gateway_response` LONGTEXT DEFAULT NULL,
  `paid_at` DATETIME DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_order` (`order_id`),
  KEY `idx_status` (`status`),
  KEY `idx_txn` (`txn_ref`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `product_images` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `product_id` INT(10) UNSIGNED NOT NULL,
  `path` VARCHAR(255) NOT NULL,
  `sort_order` INT(11) NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_product` (`product_id`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `product_variants` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `product_id` INT(10) UNSIGNED NOT NULL,
  `variant_name` VARCHAR(200) NOT NULL,
  `sku` VARCHAR(100) DEFAULT NULL,
  `price_modifier` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  `stock_qty` INT(11) NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_product` (`product_id`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `products` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `seller_id` INT(10) UNSIGNED NOT NULL,
  `category_id` INT(10) UNSIGNED NOT NULL,
  `name_en` VARCHAR(255) NOT NULL,
  `name_am` VARCHAR(255) NOT NULL DEFAULT '',
  `slug` VARCHAR(255) NOT NULL,
  `description_en` TEXT DEFAULT NULL,
  `description_am` TEXT DEFAULT NULL,
  `price` DECIMAL(12,2) NOT NULL,
  `compare_price` DECIMAL(12,2) DEFAULT NULL,
  `cost_price` DECIMAL(12,2) DEFAULT NULL,
  `sku` VARCHAR(100) DEFAULT NULL,
  `barcode` VARCHAR(100) DEFAULT NULL,
  `weight_grams` INT(10) UNSIGNED DEFAULT NULL,
  `images` LONGTEXT DEFAULT NULL,
  `variants` LONGTEXT DEFAULT NULL,
  `specs` LONGTEXT DEFAULT NULL,
  `stock_qty` INT(11) NOT NULL DEFAULT 0,
  `low_stock_alert` INT(11) NOT NULL DEFAULT 5,
  `avg_rating` DECIMAL(3,2) NOT NULL DEFAULT 0.00,
  `review_count` INT(10) UNSIGNED NOT NULL DEFAULT 0,
  `sales_count` INT(10) UNSIGNED NOT NULL DEFAULT 0,
  `view_count` INT(10) UNSIGNED NOT NULL DEFAULT 0,
  `badge` ENUM('sale','new','hot','ltd','') NOT NULL DEFAULT '',
  `is_featured` TINYINT(1) NOT NULL DEFAULT 0,
  `status` ENUM('active','pending','flagged','removed','draft') NOT NULL DEFAULT 'pending',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `sold_count` INT(10) UNSIGNED NOT NULL DEFAULT 0,
  `is_dropship` TINYINT(1) NOT NULL DEFAULT 0,
  `supplier_id` INT(10) UNSIGNED DEFAULT NULL,
  `supplier_sku` VARCHAR(120) DEFAULT NULL,
  `supplier_product_url` VARCHAR(500) DEFAULT NULL,
  `dropship_lead_days_min` SMALLINT(5) UNSIGNED DEFAULT NULL,
  `dropship_lead_days_max` SMALLINT(5) UNSIGNED DEFAULT NULL,
  PRIMARY KEY (`id`),
  FULLTEXT KEY `ft_products_search` (`name_en`,`name_am`,`description_en`,`description_am`),
  FULLTEXT KEY `ft_search` (`name_en`,`name_am`,`description_en`),
  KEY `idx_badge` (`badge`),
  KEY `idx_category` (`category_id`),
  KEY `idx_featured` (`is_featured`),
  KEY `idx_price` (`price`),
  KEY `idx_rating` (`avg_rating`),
  KEY `idx_seller_status` (`seller_id`,`status`),
  KEY `idx_status` (`status`),
  UNIQUE KEY `uniq_slug` (`seller_id`,`slug`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `promotions` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `title_en` VARCHAR(200) NOT NULL,
  `title_am` VARCHAR(200) NOT NULL DEFAULT '',
  `type` ENUM('homepage_hero','flash_sale','category_banner','payment_promo','search_featured') NOT NULL,
  `image_url` VARCHAR(255) DEFAULT NULL,
  `link_url` VARCHAR(255) DEFAULT NULL,
  `discount_pct` DECIMAL(5,2) DEFAULT NULL,
  `coupon_code` VARCHAR(30) DEFAULT NULL,
  `target_audience` ENUM('all','buyers','sellers','hawassa','addis','gold_members') NOT NULL DEFAULT 'all',
  `status` ENUM('active','scheduled','ended','draft') NOT NULL DEFAULT 'draft',
  `starts_at` DATETIME NOT NULL,
  `ends_at` DATETIME DEFAULT NULL,
  `impressions` INT(10) UNSIGNED NOT NULL DEFAULT 0,
  `clicks` INT(10) UNSIGNED NOT NULL DEFAULT 0,
  `created_by` INT(10) UNSIGNED DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `reviews` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `product_id` INT(10) UNSIGNED NOT NULL,
  `user_id` INT(10) UNSIGNED NOT NULL,
  `order_item_id` INT(10) UNSIGNED DEFAULT NULL,
  `rating` TINYINT(3) UNSIGNED NOT NULL,
  `title` VARCHAR(150) DEFAULT NULL,
  `body` TEXT DEFAULT NULL,
  `is_verified` TINYINT(1) NOT NULL DEFAULT 0,
  `helpful_count` INT(10) UNSIGNED NOT NULL DEFAULT 0,
  `seller_reply` TEXT DEFAULT NULL,
  `replied_at` DATETIME DEFAULT NULL,
  `status` ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_product` (`product_id`),
  KEY `idx_rating` (`rating`),
  KEY `order_item_id` (`order_item_id`),
  UNIQUE KEY `uniq_user_product` (`user_id`,`product_id`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `seller_payouts` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `seller_id` INT(10) UNSIGNED NOT NULL,
  `amount` DECIMAL(12,2) NOT NULL,
  `method` ENUM('etel_pay','telebirr','cbe_birr','bank_transfer') NOT NULL,
  `account` VARCHAR(100) NOT NULL,
  `status` ENUM('pending','approved','processing','completed','rejected') NOT NULL DEFAULT 'pending',
  `approved_by` INT(10) UNSIGNED DEFAULT NULL,
  `txn_ref` VARCHAR(30) DEFAULT NULL,
  `notes` TEXT DEFAULT NULL,
  `requested_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `processed_at` DATETIME DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `approved_by` (`approved_by`),
  KEY `idx_seller` (`seller_id`),
  KEY `idx_status` (`status`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `sellers` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT(10) UNSIGNED NOT NULL,
  `store_name` VARCHAR(150) NOT NULL,
  `store_name_am` VARCHAR(150) NOT NULL DEFAULT '',
  `store_slug` VARCHAR(150) NOT NULL,
  `description_en` TEXT DEFAULT NULL,
  `description_am` TEXT DEFAULT NULL,
  `logo_url` VARCHAR(255) DEFAULT NULL,
  `banner_url` VARCHAR(255) DEFAULT NULL,
  `phone` VARCHAR(20) DEFAULT NULL,
  `email` VARCHAR(160) DEFAULT NULL,
  `city` VARCHAR(60) NOT NULL DEFAULT 'Hawassa',
  `address` VARCHAR(255) DEFAULT NULL,
  `tin_number` VARCHAR(50) DEFAULT NULL,
  `payout_method` ENUM('etel_pay','telebirr','cbe_birr','bank_transfer') NOT NULL DEFAULT 'etel_pay',
  `payout_account` VARCHAR(100) DEFAULT NULL,
  `payout_bank_name` VARCHAR(100) DEFAULT NULL,
  `total_sales` INT(10) UNSIGNED NOT NULL DEFAULT 0,
  `total_revenue` DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  `avg_rating` DECIMAL(3,2) NOT NULL DEFAULT 0.00,
  `review_count` INT(10) UNSIGNED NOT NULL DEFAULT 0,
  `tier` ENUM('Bronze','Silver','Gold') NOT NULL DEFAULT 'Bronze',
  `status` ENUM('pending','active','under_review','suspended','banned') NOT NULL DEFAULT 'pending',
  `verified_at` DATETIME DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `pickup_lat` DECIMAL(10,7) DEFAULT NULL,
  `pickup_lng` DECIMAL(10,7) DEFAULT NULL,
  `pickup_address` VARCHAR(255) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_status` (`status`),
  KEY `idx_tier` (`tier`),
  UNIQUE KEY `store_slug` (`store_slug`),
  KEY `user_id` (`user_id`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `settings` (
  `key_name` VARCHAR(120) NOT NULL,
  `value` TEXT DEFAULT NULL,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`key_name`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `suppliers` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `seller_id` INT(10) UNSIGNED DEFAULT NULL,
  `name` VARCHAR(160) NOT NULL,
  `contact_email` VARCHAR(190) DEFAULT NULL,
  `contact_phone` VARCHAR(32) DEFAULT NULL,
  `website` VARCHAR(255) DEFAULT NULL,
  `notes` VARCHAR(500) DEFAULT NULL,
  `created_at` DATETIME NOT NULL,
  `updated_at` DATETIME NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_seller` (`seller_id`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `transactions` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `txn_ref` VARCHAR(30) NOT NULL,
  `order_id` INT(10) UNSIGNED DEFAULT NULL,
  `user_id` INT(10) UNSIGNED DEFAULT NULL,
  `seller_id` INT(10) UNSIGNED DEFAULT NULL,
  `type` ENUM('payment','refund','payout','topup','cashback','fee') NOT NULL,
  `method` ENUM('etel_pay','telebirr','cbe_birr','amole','bank_transfer','cash') NOT NULL,
  `amount` DECIMAL(12,2) NOT NULL,
  `currency` CHAR(3) NOT NULL DEFAULT 'ETB',
  `status` ENUM('pending','completed','failed','reversed') NOT NULL DEFAULT 'pending',
  `gateway_ref` VARCHAR(100) DEFAULT NULL,
  `gateway_resp` LONGTEXT DEFAULT NULL,
  `notes` VARCHAR(255) DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_method` (`method`),
  KEY `idx_order` (`order_id`),
  KEY `idx_status` (`status`),
  KEY `idx_user` (`user_id`),
  KEY `seller_id` (`seller_id`),
  UNIQUE KEY `txn_ref` (`txn_ref`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `user_addresses` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT(10) UNSIGNED NOT NULL,
  `label` VARCHAR(50) NOT NULL DEFAULT 'Home',
  `full_name` VARCHAR(150) NOT NULL,
  `phone` VARCHAR(30) NOT NULL,
  `city` VARCHAR(100) NOT NULL,
  `sub_city` VARCHAR(100) DEFAULT NULL,
  `wereda` VARCHAR(50) DEFAULT NULL,
  `address_detail` TEXT DEFAULT NULL,
  `is_default` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_user` (`user_id`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `user_display_prefs` (
  `owner_key` VARCHAR(64) NOT NULL,
  `prefs_json` VARCHAR(255) NOT NULL,
  `version` INT(10) UNSIGNED NOT NULL DEFAULT 1,
  `updated_at` DATETIME NOT NULL,
  PRIMARY KEY (`owner_key`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `user_roles` (
  `user_id` INT(10) UNSIGNED NOT NULL,
  `role` ENUM('customer','vendor','courier','admin') NOT NULL,
  `granted_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`,`role`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `user_sessions` (
  `id` VARCHAR(64) NOT NULL,
  `user_id` INT(10) UNSIGNED NOT NULL,
  `payload` TEXT DEFAULT NULL,
  `ip` VARCHAR(64) DEFAULT NULL,
  `user_agent` VARCHAR(255) DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `expires_at` DATETIME DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_user` (`user_id`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `users` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `full_name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(190) NOT NULL,
  `phone` VARCHAR(32) DEFAULT NULL,
  `password_hash` VARCHAR(255) NOT NULL DEFAULT '',
  `locale` ENUM('en','am') NOT NULL DEFAULT 'en',
  `avatar` VARCHAR(255) DEFAULT NULL,
  `status` ENUM('active','banned','pending') NOT NULL DEFAULT 'active',
  `email_verified_at` DATETIME DEFAULT NULL,
  `last_login_at` DATETIME DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_phone` (`phone`),
  UNIQUE KEY `uq_email` (`email`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `vendor_payouts` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `vendor_id` INT(10) UNSIGNED NOT NULL,
  `amount` DECIMAL(12,2) NOT NULL,
  `method` ENUM('bank','telebirr','cbe','cash') NOT NULL DEFAULT 'bank',
  `status` ENUM('pending','approved','paid','rejected') NOT NULL DEFAULT 'pending',
  `reference` VARCHAR(120) DEFAULT NULL,
  `note` VARCHAR(255) DEFAULT NULL,
  `requested_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `processed_at` DATETIME DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_vendor` (`vendor_id`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `vendors` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT(10) UNSIGNED NOT NULL,
  `shop_name` VARCHAR(160) NOT NULL,
  `shop_slug` VARCHAR(180) NOT NULL,
  `tagline_en` VARCHAR(255) DEFAULT NULL,
  `tagline_am` VARCHAR(255) DEFAULT NULL,
  `description_en` TEXT DEFAULT NULL,
  `description_am` TEXT DEFAULT NULL,
  `logo` VARCHAR(255) DEFAULT NULL,
  `banner` VARCHAR(255) DEFAULT NULL,
  `business_type` ENUM('individual','company','cooperative') NOT NULL DEFAULT 'individual',
  `tin_number` VARCHAR(64) DEFAULT NULL,
  `trade_license` VARCHAR(255) DEFAULT NULL,
  `phone` VARCHAR(32) DEFAULT NULL,
  `email` VARCHAR(190) DEFAULT NULL,
  `region` VARCHAR(80) DEFAULT NULL,
  `city` VARCHAR(80) DEFAULT NULL,
  `subcity` VARCHAR(80) DEFAULT NULL,
  `status` ENUM('pending','approved','suspended','rejected') NOT NULL DEFAULT 'pending',
  `commission_pct` DECIMAL(5,2) NOT NULL DEFAULT 10.00,
  `rating_avg` DECIMAL(3,2) NOT NULL DEFAULT 0.00,
  `rating_count` INT(10) UNSIGNED NOT NULL DEFAULT 0,
  `approved_at` DATETIME DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_status` (`status`),
  UNIQUE KEY `uq_slug` (`shop_slug`),
  UNIQUE KEY `uq_user` (`user_id`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `wishlist` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT(10) UNSIGNED NOT NULL,
  `product_id` INT(10) UNSIGNED NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_user` (`user_id`),
  UNIQUE KEY `uq_user_product` (`user_id`,`product_id`)
) ENGINE=InnoDB COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `product_requests` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT(10) UNSIGNED NOT NULL,
  `query` VARCHAR(80) NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_user_query` (`user_id`, `query`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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

CREATE TABLE IF NOT EXISTS `shop_profile` (
  `seller_id` INT(10) UNSIGNED NOT NULL,
  `public_phone` VARCHAR(30) NOT NULL DEFAULT '',
  `show_map` TINYINT(1) NOT NULL DEFAULT 0,
  `opens` VARCHAR(5) NOT NULL DEFAULT '',
  `closes` VARCHAR(5) NOT NULL DEFAULT '',
  PRIMARY KEY (`seller_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `deals` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `product_id` INT(10) UNSIGNED NOT NULL,
  `seller_id` INT(10) UNSIGNED NOT NULL,
  `price` DECIMAL(12,2) NOT NULL,
  `old_price` DECIMAL(12,2) NOT NULL,
  `qty` INT(10) UNSIGNED NOT NULL,
  `starts_at` DATETIME NOT NULL,
  `ends_at` DATETIME NOT NULL,
  `ended_at` DATETIME DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_product` (`product_id`),
  KEY `idx_ends` (`ends_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `saved_prices` (
  `user_id` INT(10) UNSIGNED NOT NULL,
  `product_id` INT(10) UNSIGNED NOT NULL,
  `price` DECIMAL(12,2) NOT NULL,
  PRIMARY KEY (`user_id`, `product_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
