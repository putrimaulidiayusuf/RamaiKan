-- Migration: Add Cashier Role, Cashier Management, and POS Tables
-- Date: 2026-09-07

-- 1. Update user role ENUM to include 'CASHIER'
ALTER TABLE `users` MODIFY COLUMN `role` ENUM('VISITOR','ORGANIZER','GATE_STAFF','VENDOR','CASHIER','SUPER_ADMIN') NOT NULL;

-- 2. Create cashiers table
CREATE TABLE IF NOT EXISTS `cashiers` (
  `id` VARCHAR(36) NOT NULL,
  `vendor_id` VARCHAR(36) NOT NULL,
  `user_id` VARCHAR(36) NOT NULL,
  `cashier_code` VARCHAR(50) NOT NULL,
  `login_code_hash` VARCHAR(255) NOT NULL,
  `phone` VARCHAR(50) DEFAULT NULL,
  `status` ENUM('ACTIVE','INACTIVE') NOT NULL DEFAULT 'ACTIVE',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `deleted_at` DATETIME DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_cashiers_user_id` (`user_id`),
  UNIQUE KEY `uq_cashiers_code` (`cashier_code`),
  KEY `idx_cashiers_vendor_id` (`vendor_id`),
  CONSTRAINT `fk_cashiers_vendor` FOREIGN KEY (`vendor_id`) REFERENCES `vendors` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_cashiers_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Create cashier_assignments table
CREATE TABLE IF NOT EXISTS `cashier_assignments` (
  `id` VARCHAR(36) NOT NULL,
  `cashier_id` VARCHAR(36) NOT NULL,
  `booth_id` VARCHAR(36) NOT NULL,
  `start_at` DATETIME NOT NULL,
  `end_at` DATETIME DEFAULT NULL,
  `status` ENUM('ACTIVE','ENDED','CANCELLED') NOT NULL DEFAULT 'ACTIVE',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_cashier_assignments_cashier_id` (`cashier_id`),
  KEY `idx_cashier_assignments_booth_id` (`booth_id`),
  CONSTRAINT `fk_cashier_assignments_cashier` FOREIGN KEY (`cashier_id`) REFERENCES `cashiers` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_cashier_assignments_booth` FOREIGN KEY (`booth_id`) REFERENCES `booths` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Ensure pos_orders has order_number, payment_reference, and cashier_id
CREATE TABLE IF NOT EXISTS `pos_orders` (
  `id` VARCHAR(36) NOT NULL,
  `order_number` VARCHAR(50) NOT NULL,
  `payment_reference` VARCHAR(100) NOT NULL,
  `vendor_id` VARCHAR(36) NOT NULL,
  `booth_id` VARCHAR(36) NOT NULL,
  `cashier_id` VARCHAR(36) DEFAULT NULL,
  `status` ENUM('PENDING_CONFIRMATION','COMPLETED','CANCELLED','EXPIRED') NOT NULL DEFAULT 'PENDING_CONFIRMATION',
  `subtotal` DECIMAL(15,2) NOT NULL DEFAULT 0.00,
  `discount_amount` DECIMAL(15,2) NOT NULL DEFAULT 0.00,
  `tax_amount` DECIMAL(15,2) NOT NULL DEFAULT 0.00,
  `total_amount` DECIMAL(15,2) NOT NULL DEFAULT 0.00,
  `notes` TEXT DEFAULT NULL,
  `idempotency_key` VARCHAR(100) DEFAULT NULL,
  `expires_at` DATETIME NOT NULL,
  `confirmed_at` DATETIME DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_pos_orders_number` (`order_number`),
  UNIQUE KEY `uq_pos_orders_payref` (`payment_reference`),
  KEY `idx_pos_orders_vendor` (`vendor_id`),
  KEY `idx_pos_orders_booth` (`booth_id`),
  KEY `idx_pos_orders_cashier` (`cashier_id`),
  KEY `idx_pos_orders_status` (`status`),
  CONSTRAINT `fk_pos_orders_vendor_new` FOREIGN KEY (`vendor_id`) REFERENCES `vendors` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_pos_orders_booth_new` FOREIGN KEY (`booth_id`) REFERENCES `booths` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_pos_orders_cashier_new` FOREIGN KEY (`cashier_id`) REFERENCES `cashiers` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Ensure pos_order_items table exists
CREATE TABLE IF NOT EXISTS `pos_order_items` (
  `id` VARCHAR(36) NOT NULL,
  `pos_order_id` VARCHAR(36) NOT NULL,
  `product_id` VARCHAR(36) NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `price` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `quantity` INT NOT NULL DEFAULT 1,
  `subtotal` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_pos_order_items_order` (`pos_order_id`),
  KEY `idx_pos_order_items_product` (`product_id`),
  CONSTRAINT `fk_pos_order_items_order_new` FOREIGN KEY (`pos_order_id`) REFERENCES `pos_orders` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_pos_order_items_product_new` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
