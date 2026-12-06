-- Migration 122: Staff and demo team (Admin > System > Staff & demo team, Super Admin only).
-- staff_members: one row for each account made on that page (kind real = an EtelID member with a role, demo = a test account).
-- staff_audit_log: who changed what (demo accounts carry a DEMO flag).
-- The server also creates both tables by itself on first use, so running this file is optional. Additive and idempotent.
-- The ready-made staff roles are written to role_permissions once by the server (api/lib/staff_roles.php), not here.

CREATE TABLE IF NOT EXISTS `staff_members` (
  `id`         INT(11)      NOT NULL AUTO_INCREMENT,
  `user_id`    INT(11)      NOT NULL,
  `kind`       VARCHAR(10)  NOT NULL DEFAULT 'real',
  `role_name`  VARCHAR(100) NOT NULL,
  `demo_key`   VARCHAR(60)  NULL,
  `status`     VARCHAR(12)  NOT NULL DEFAULT 'active',
  `created_by` INT(11)      NULL,
  `created_at` DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_staff_user` (`user_id`),
  KEY `idx_staff_kind` (`kind`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `staff_audit_log` (
  `id`         INT(11)      NOT NULL AUTO_INCREMENT,
  `actor_id`   INT(11)      NOT NULL DEFAULT 0,
  `actor_name` VARCHAR(120) NOT NULL DEFAULT '',
  `actor_demo` TINYINT(1)   NOT NULL DEFAULT 0,
  `action`     VARCHAR(60)  NOT NULL,
  `target_id`  INT(11)      NOT NULL DEFAULT 0,
  `detail`     VARCHAR(255) NOT NULL DEFAULT '',
  `created_at` DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_audit_created` (`created_at`),
  KEY `idx_audit_actor` (`actor_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
