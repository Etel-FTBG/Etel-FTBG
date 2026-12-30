-- Migration 125: digital agreements (rider, customer, driver, courier, service giver, field agent).
-- agreement_signatures keeps the exact text each person signed. agreement_settings keeps the owner's values, switches and text.
-- Additive and idempotent: two CREATE TABLE IF NOT EXISTS, no ALTER, no seed rows.

CREATE TABLE IF NOT EXISTS `agreement_signatures` (
  `id`         INT(11)      NOT NULL AUTO_INCREMENT,
  `user_id`    INT(11)      NOT NULL,
  `role_key`   VARCHAR(20)  NOT NULL,
  `version`    CHAR(12)     NOT NULL,
  `body`       MEDIUMTEXT   NOT NULL,
  `fields`     TEXT         NOT NULL,
  `signature`  MEDIUMTEXT   NOT NULL,
  `signed_at`  DATETIME     NOT NULL,
  `ip`         VARCHAR(45)  NOT NULL DEFAULT '',
  `user_agent` VARCHAR(255) NOT NULL DEFAULT '',
  `doc_hash`   CHAR(64)     NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_agr_user_version` (`user_id`,`role_key`,`version`),
  KEY `idx_agr_role` (`role_key`,`signed_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `agreement_settings` (
  `setting_key`   VARCHAR(40) NOT NULL,
  `setting_value` MEDIUMTEXT  NOT NULL,
  `updated_at`    DATETIME    DEFAULT NULL,
  PRIMARY KEY (`setting_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
