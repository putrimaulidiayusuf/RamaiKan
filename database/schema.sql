-- =========================================================
-- RAMAIKAN - FINAL DATABASE SCHEMA
-- MariaDB 10.4+
-- =========================================================

CREATE DATABASE IF NOT EXISTS ramai_kan
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;

USE ramai_kan;


-- =========================================================
-- 1. TENANTS
-- =========================================================

CREATE TABLE tenants (
    id VARCHAR(36) NOT NULL,
    name VARCHAR(100) NOT NULL,
    subdomain VARCHAR(50) NOT NULL,
    custom_domain VARCHAR(100) NULL,
    logo_url VARCHAR(255) NULL,
    status ENUM('ACTIVE', 'SUSPENDED', 'DELETED') NOT NULL DEFAULT 'ACTIVE',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    UNIQUE KEY uq_tenants_subdomain (subdomain),
    UNIQUE KEY uq_tenants_custom_domain (custom_domain)
) ENGINE=InnoDB;


-- =========================================================
-- 2. USERS
-- =========================================================

CREATE TABLE users (
    id VARCHAR(36) NOT NULL,
    tenant_id VARCHAR(36) NULL,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL,
    password VARCHAR(255) NOT NULL,
    phone VARCHAR(20) NULL,
    role ENUM(
        'VISITOR',
        'ORGANIZER',
        'GATE_STAFF',
        'VENDOR',
        'SUPER_ADMIN'
    ) NOT NULL,
    provider VARCHAR(30) NOT NULL DEFAULT 'LOCAL',
    provider_id VARCHAR(100) NULL,
    avatar_url VARCHAR(255) NULL,
    status ENUM(
        'ACTIVE',
        'INACTIVE',
        'SUSPENDED'
    ) NOT NULL DEFAULT 'ACTIVE',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    UNIQUE KEY uq_users_email (email),
    KEY idx_users_tenant_id (tenant_id),

    CONSTRAINT fk_users_tenant
        FOREIGN KEY (tenant_id)
        REFERENCES tenants(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL
) ENGINE=InnoDB;


-- =========================================================
-- 3. ORGANIZERS
-- =========================================================

CREATE TABLE organizers (
    id VARCHAR(36) NOT NULL,
    tenant_id VARCHAR(36) NOT NULL,
    user_id VARCHAR(36) NOT NULL,
    company_name VARCHAR(100) NOT NULL,
    address TEXT NULL,
    phone VARCHAR(20) NULL,
    description TEXT NULL,
    logo_url VARCHAR(255) NULL,
    status ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    UNIQUE KEY uq_organizers_user_id (user_id),
    KEY idx_organizers_tenant_id (tenant_id),

    CONSTRAINT fk_organizers_tenant
        FOREIGN KEY (tenant_id)
        REFERENCES tenants(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_organizers_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE=InnoDB;


-- =========================================================
-- 4. ORGANIZER STAFFS
-- =========================================================

CREATE TABLE organizer_staffs (
    id VARCHAR(36) NOT NULL,
    organizer_id VARCHAR(36) NOT NULL,
    user_id VARCHAR(36) NOT NULL,
    position VARCHAR(50) NULL,
    status ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    UNIQUE KEY uq_organizer_staffs_user_id (user_id),
    KEY idx_organizer_staffs_organizer_id (organizer_id),

    CONSTRAINT fk_organizer_staffs_organizer
        FOREIGN KEY (organizer_id)
        REFERENCES organizers(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT fk_organizer_staffs_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE=InnoDB;


-- =========================================================
-- 5. VENUES
-- =========================================================

CREATE TABLE venues (
    id VARCHAR(36) NOT NULL,
    tenant_id VARCHAR(36) NOT NULL,
    organizer_id VARCHAR(36) NOT NULL,
    name VARCHAR(100) NOT NULL,
    address TEXT NOT NULL,
    city VARCHAR(50) NOT NULL,
    capacity INT NOT NULL,
    latitude DOUBLE NULL,
    longitude DOUBLE NULL,
    status ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    KEY idx_venues_tenant_id (tenant_id),
    KEY idx_venues_organizer_id (organizer_id),

    CONSTRAINT fk_venues_tenant
        FOREIGN KEY (tenant_id)
        REFERENCES tenants(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_venues_organizer
        FOREIGN KEY (organizer_id)
        REFERENCES organizers(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE=InnoDB;


-- =========================================================
-- 6. SEAT MAPS
-- =========================================================

CREATE TABLE seat_maps (
    id VARCHAR(36) NOT NULL,
    venue_id VARCHAR(36) NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT NULL,
    row_count INT NOT NULL DEFAULT 0,
    col_count INT NOT NULL DEFAULT 0,
    layout_url VARCHAR(255) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    KEY idx_seat_maps_venue_id (venue_id),

    CONSTRAINT fk_seat_maps_venue
        FOREIGN KEY (venue_id)
        REFERENCES venues(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE
) ENGINE=InnoDB;


-- =========================================================
-- 7. EVENTS
-- =========================================================

CREATE TABLE events (
    id VARCHAR(36) NOT NULL,
    tenant_id VARCHAR(36) NOT NULL,
    organizer_id VARCHAR(36) NOT NULL,
    venue_id VARCHAR(36) NOT NULL,
    seat_layout_url VARCHAR(500) NULL,
    seat_map_id VARCHAR(36) NULL,
    title VARCHAR(150) NOT NULL,
    description TEXT NULL,
    banner_url VARCHAR(255) NULL,
    start_at DATETIME NOT NULL,
    end_at DATETIME NOT NULL,
    status ENUM(
        'DRAFT',
        'PENDING_REVIEW',
        'PUBLISHED',
        'CANCELLED',
        'COMPLETED'
    ) NOT NULL DEFAULT 'DRAFT',
    scale VARCHAR(30) NOT NULL DEFAULT 'LARGE_COMMERCIAL',
    category VARCHAR(50) NOT NULL DEFAULT 'CONCERT_MUSIC',
    compliance_checklist TEXT NULL,
    promotion_banner_url VARCHAR(500) NULL,
    promotion_description VARCHAR(1000) NULL,
    promotion_status VARCHAR(50) NOT NULL DEFAULT 'NONE',
    admin_review_checklist TEXT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    KEY idx_events_tenant_id (tenant_id),
    KEY idx_events_organizer_id (organizer_id),
    KEY idx_events_venue_id (venue_id),
    KEY idx_events_seat_map_id (seat_map_id),

    CONSTRAINT fk_events_tenant
        FOREIGN KEY (tenant_id)
        REFERENCES tenants(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_events_organizer
        FOREIGN KEY (organizer_id)
        REFERENCES organizers(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_events_venue
        FOREIGN KEY (venue_id)
        REFERENCES venues(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_events_seat_map
        FOREIGN KEY (seat_map_id)
        REFERENCES seat_maps(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL
) ENGINE=InnoDB;


-- =========================================================
-- 8. EVENT SCHEDULES
-- =========================================================

CREATE TABLE event_schedules (
    id VARCHAR(36) NOT NULL,
    event_id VARCHAR(36) NOT NULL,
    name VARCHAR(100) NOT NULL,
    start_time DATETIME NOT NULL,
    end_time DATETIME NOT NULL,
    status ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    KEY idx_event_schedules_event_id (event_id),

    CONSTRAINT fk_event_schedules_event
        FOREIGN KEY (event_id)
        REFERENCES events(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE
) ENGINE=InnoDB;


-- =========================================================
-- 9. TICKET CATEGORIES
-- =========================================================

CREATE TABLE ticket_categories (
    id VARCHAR(36) NOT NULL,
    event_id VARCHAR(36) NOT NULL,
    name VARCHAR(50) NOT NULL,
    description TEXT NULL,
    price DECIMAL(15,2) NOT NULL,
    capacity INT NOT NULL,
    available INT NOT NULL,
    sale_start_at DATETIME NOT NULL,
    sale_end_at DATETIME NOT NULL,
    is_refundable BOOLEAN NOT NULL DEFAULT FALSE,
    whats_included TEXT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    KEY idx_ticket_categories_event_id (event_id),

    CONSTRAINT fk_ticket_categories_event
        FOREIGN KEY (event_id)
        REFERENCES events(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE
) ENGINE=InnoDB;


-- =========================================================
-- 10. SEATS
-- =========================================================

CREATE TABLE seats (
    id VARCHAR(36) NOT NULL,
    seat_map_id VARCHAR(36) NOT NULL,
    event_id VARCHAR(36) NOT NULL,
    ticket_category_id VARCHAR(36) NOT NULL,
    row_label VARCHAR(10) NOT NULL,
    seat_number INT NOT NULL,
    status ENUM(
        'AVAILABLE',
        'HELD',
        'BOOKED',
        'BLOCKED'
    ) NOT NULL DEFAULT 'AVAILABLE',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),

    UNIQUE KEY uq_seats_event_map_row_num
        (event_id, seat_map_id, row_label, seat_number),

    KEY idx_seats_event_id (event_id),
    KEY idx_seats_seat_map_id (seat_map_id),
    KEY idx_seats_ticket_category_id (ticket_category_id),

    CONSTRAINT fk_seats_seat_map
        FOREIGN KEY (seat_map_id)
        REFERENCES seat_maps(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_seats_event
        FOREIGN KEY (event_id)
        REFERENCES events(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT fk_seats_ticket_category
        FOREIGN KEY (ticket_category_id)
        REFERENCES ticket_categories(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE=InnoDB;


-- =========================================================
-- 11. TICKET HOLDS
-- =========================================================

CREATE TABLE ticket_holds (
    id VARCHAR(36) NOT NULL,
    schedule_id VARCHAR(36) NOT NULL,
    ticket_category_id VARCHAR(36) NOT NULL,
    seat_id VARCHAR(36) NULL,
    user_id VARCHAR(36) NOT NULL,
    expires_at DATETIME NOT NULL,
    status ENUM(
        'HELD',
        'RELEASED',
        'CHECKED_OUT'
    ) NOT NULL DEFAULT 'HELD',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    KEY idx_ticket_holds_schedule_id (schedule_id),
    KEY idx_ticket_holds_ticket_category_id (ticket_category_id),
    KEY idx_ticket_holds_user_id (user_id),
    KEY idx_ticket_holds_expires_at (expires_at),
    KEY idx_ticket_holds_seat_id (seat_id),

    CONSTRAINT fk_ticket_holds_schedule
        FOREIGN KEY (schedule_id)
        REFERENCES event_schedules(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT fk_ticket_holds_ticket_category
        FOREIGN KEY (ticket_category_id)
        REFERENCES ticket_categories(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_ticket_holds_seat
        FOREIGN KEY (seat_id)
        REFERENCES seats(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT fk_ticket_holds_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE=InnoDB;


-- =========================================================
-- 12. ORDERS
-- =========================================================

CREATE TABLE orders (
    id VARCHAR(36) NOT NULL,
    user_id VARCHAR(36) NOT NULL,
    event_id VARCHAR(36) NOT NULL,
    status ENUM(
        'PENDING_PAYMENT',
        'PAID',
        'EXPIRED',
        'CANCELLED'
    ) NOT NULL DEFAULT 'PENDING_PAYMENT',
    subtotal DECIMAL(15,2) NOT NULL,
    discount_amount DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    total_amount DECIMAL(15,2) NOT NULL,
    expires_at DATETIME NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    KEY idx_orders_user_id (user_id),
    KEY idx_orders_event_id (event_id),

    CONSTRAINT fk_orders_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_orders_event
        FOREIGN KEY (event_id)
        REFERENCES events(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE=InnoDB;


-- =========================================================
-- 13. ORDER ITEMS
-- =========================================================

CREATE TABLE order_items (
    id VARCHAR(36) NOT NULL,
    order_id VARCHAR(36) NOT NULL,
    ticket_category_id VARCHAR(36) NOT NULL,
    seat_id VARCHAR(36) NULL,
    price DECIMAL(15,2) NOT NULL,
    quantity INT NOT NULL DEFAULT 1,
    subtotal DECIMAL(15,2) NOT NULL,
    holder_name VARCHAR(100) NULL,
    holder_nik VARCHAR(30) NULL,
    holder_phone VARCHAR(30) NULL,
    holder_email VARCHAR(100) NULL,
    emergency_contact VARCHAR(100) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    KEY idx_order_items_order_id (order_id),
    KEY idx_order_items_ticket_category_id (ticket_category_id),
    KEY idx_order_items_seat_id (seat_id),

    CONSTRAINT fk_order_items_order
        FOREIGN KEY (order_id)
        REFERENCES orders(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT fk_order_items_ticket_category
        FOREIGN KEY (ticket_category_id)
        REFERENCES ticket_categories(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_order_items_seat
        FOREIGN KEY (seat_id)
        REFERENCES seats(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL
) ENGINE=InnoDB;


-- =========================================================
-- 14. TICKETS
-- =========================================================

CREATE TABLE tickets (
    id VARCHAR(36) NOT NULL,
    order_id VARCHAR(36) NOT NULL,
    order_item_id VARCHAR(36) NOT NULL,
    ticket_category_id VARCHAR(36) NOT NULL,
    seat_id VARCHAR(36) NULL,
    ticket_code VARCHAR(50) NOT NULL,
    dynamic_qr_token VARCHAR(255) NULL,
    expires_at DATETIME NULL,
    status ENUM(
        'UNUSED',
        'USED',
        'VOID',
        'CANCELLED',
        'REFUNDED'
    ) NOT NULL DEFAULT 'UNUSED',
    holder_name VARCHAR(100) NOT NULL,
    holder_nik VARCHAR(30) NULL,
    holder_email VARCHAR(100) NOT NULL,
    holder_phone VARCHAR(30) NULL,
    emergency_contact VARCHAR(30) NULL,
    used_at DATETIME NULL,
    scanned_by VARCHAR(100) NULL,
    gate_name VARCHAR(100) NULL,
    session_name VARCHAR(100) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    UNIQUE KEY uq_tickets_ticket_code (ticket_code),
    KEY idx_tickets_order_id (order_id),
    KEY idx_tickets_order_item_id (order_item_id),
    KEY idx_tickets_ticket_category_id (ticket_category_id),
    KEY idx_tickets_seat_id (seat_id),

    CONSTRAINT fk_tickets_order
        FOREIGN KEY (order_id)
        REFERENCES orders(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_tickets_order_item
        FOREIGN KEY (order_item_id)
        REFERENCES order_items(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_tickets_ticket_category
        FOREIGN KEY (ticket_category_id)
        REFERENCES ticket_categories(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_tickets_seat
        FOREIGN KEY (seat_id)
        REFERENCES seats(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL
) ENGINE=InnoDB;


-- =========================================================
-- 15. PAYMENTS
-- =========================================================

CREATE TABLE payments (
    id VARCHAR(36) NOT NULL,
    order_id VARCHAR(36) NOT NULL,
    payment_method ENUM(
        'VIRTUAL_ACCOUNT',
        'CREDIT_CARD',
        'QRIS'
    ) NOT NULL,
    transaction_id VARCHAR(100) NULL,
    amount DECIMAL(15,2) NOT NULL,
    status ENUM(
        'PENDING',
        'SETTLED',
        'FAILED',
        'EXPIRED'
    ) NOT NULL DEFAULT 'PENDING',
    paid_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    UNIQUE KEY uq_payments_transaction_id (transaction_id),
    UNIQUE KEY uq_payments_order_id (order_id),

    CONSTRAINT fk_payments_order
        FOREIGN KEY (order_id)
        REFERENCES orders(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE=InnoDB;


-- =========================================================
-- 16. PAYMENT CALLBACKS
-- =========================================================

CREATE TABLE payment_callbacks (
    id VARCHAR(36) NOT NULL,
    payment_id VARCHAR(36) NOT NULL,
    gateway VARCHAR(50) NOT NULL,
    transaction_id VARCHAR(100) NOT NULL,
    status VARCHAR(50) NOT NULL,
    payload JSON NOT NULL,
    received_at DATETIME NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    KEY idx_payment_callbacks_payment_id (payment_id),
    KEY idx_payment_callbacks_transaction_id (transaction_id),

    CONSTRAINT fk_payment_callbacks_payment
        FOREIGN KEY (payment_id)
        REFERENCES payments(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE
) ENGINE=InnoDB;


-- =========================================================
-- 17. WALLETS
-- =========================================================

CREATE TABLE wallets (
    id VARCHAR(36) NOT NULL,
    user_id VARCHAR(36) NOT NULL,
    balance DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    status ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    UNIQUE KEY uq_wallets_user_id (user_id),

    CONSTRAINT fk_wallets_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE=InnoDB;


-- =========================================================
-- 18. WALLET TRANSACTIONS
-- =========================================================

CREATE TABLE wallet_transactions (
    id VARCHAR(36) NOT NULL,
    wallet_id VARCHAR(36) NOT NULL,
    type ENUM(
        'TOP_UP',
        'PAYMENT',
        'REFUND',
        'PAYOUT',
        'FEE'
    ) NOT NULL,
    amount DECIMAL(15,2) NOT NULL,
    reference_type ENUM(
        'ORDER',
        'REFUND',
        'PAYOUT',
        'BOOTH_TRANSACTION'
    ) NOT NULL,
    reference_id VARCHAR(36) NOT NULL,
    description VARCHAR(255) NULL,
    status ENUM(
        'PENDING',
        'COMPLETED',
        'FAILED'
    ) NOT NULL DEFAULT 'PENDING',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    KEY idx_wallet_transactions_wallet_id (wallet_id),
    KEY idx_wallet_transactions_reference
        (reference_type, reference_id),

    CONSTRAINT fk_wallet_transactions_wallet
        FOREIGN KEY (wallet_id)
        REFERENCES wallets(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE=InnoDB;


-- =========================================================
-- 19. VENDORS
-- =========================================================

CREATE TABLE vendors (
    id VARCHAR(36) NOT NULL,
    tenant_id VARCHAR(36) NOT NULL,
    organizer_id VARCHAR(36) NOT NULL,
    owner_id VARCHAR(36) NULL,
    name VARCHAR(100) NOT NULL,
    type ENUM(
        'FOOD',
        'MERCHANDISE',
        'OTHERS'
    ) NOT NULL,
    bank_account VARCHAR(50) NULL,
    status ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    KEY idx_vendors_tenant_id (tenant_id),
    KEY idx_vendors_organizer_id (organizer_id),
    KEY idx_vendors_owner_id (owner_id),

    CONSTRAINT fk_vendors_tenant
        FOREIGN KEY (tenant_id)
        REFERENCES tenants(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_vendors_organizer
        FOREIGN KEY (organizer_id)
        REFERENCES organizers(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_vendors_owner
        FOREIGN KEY (owner_id)
        REFERENCES users(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL
) ENGINE=InnoDB;


-- =========================================================
-- 20. BOOTHS
-- =========================================================

CREATE TABLE booths (
    id VARCHAR(36) NOT NULL,
    vendor_id VARCHAR(36) NOT NULL,
    event_id VARCHAR(36) NOT NULL,
    booth_name VARCHAR(100) NOT NULL,
    booth_location VARCHAR(100) NULL,
    status ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    KEY idx_booths_vendor_id (vendor_id),
    KEY idx_booths_event_id (event_id),

    CONSTRAINT fk_booths_vendor
        FOREIGN KEY (vendor_id)
        REFERENCES vendors(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT fk_booths_event
        FOREIGN KEY (event_id)
        REFERENCES events(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE
) ENGINE=InnoDB;


-- =========================================================
-- 20b. EVENT VENDORS (Participation, Application & Invitation)
-- =========================================================

CREATE TABLE IF NOT EXISTS event_vendors (
    id VARCHAR(36) NOT NULL,
    event_id VARCHAR(36) NOT NULL,
    vendor_id VARCHAR(36) NOT NULL,
    booth_id VARCHAR(36) NULL,
    type ENUM('APPLICATION', 'INVITATION') NOT NULL,
    status ENUM('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
    notes TEXT NULL,
    requested_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    reviewed_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    KEY idx_event_vendors_event_id (event_id),
    KEY idx_event_vendors_vendor_id (vendor_id),
    KEY idx_event_vendors_booth_id (booth_id),
    UNIQUE KEY uq_event_vendors_event_vendor (event_id, vendor_id),

    CONSTRAINT fk_event_vendors_event
        FOREIGN KEY (event_id)
        REFERENCES events(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT fk_event_vendors_vendor
        FOREIGN KEY (vendor_id)
        REFERENCES vendors(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT fk_event_vendors_booth
        FOREIGN KEY (booth_id)
        REFERENCES booths(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL
) ENGINE=InnoDB;


-- =========================================================
-- 20c. PRODUCTS & STOCKS (Vendor Inventory & POS Catalog)
-- =========================================================

CREATE TABLE IF NOT EXISTS products (
    id VARCHAR(36) NOT NULL,
    vendor_id VARCHAR(36) NOT NULL,
    booth_id VARCHAR(36) NULL,
    master_product_id VARCHAR(36) NULL,
    name VARCHAR(150) NOT NULL,
    sku VARCHAR(50) NULL,
    category VARCHAR(50) NOT NULL DEFAULT 'FOOD',
    description TEXT NULL,
    price DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    cost_price DECIMAL(12,2) NULL DEFAULT 0.00,
    stock INT NOT NULL DEFAULT 0,
    min_stock_alert INT NOT NULL DEFAULT 5,
    image_url VARCHAR(500) NULL,
    status ENUM('ACTIVE', 'INACTIVE', 'OUT_OF_STOCK') NOT NULL DEFAULT 'ACTIVE',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    KEY idx_products_vendor_id (vendor_id),
    KEY idx_products_booth_id (booth_id),
    KEY idx_products_category (category),
    KEY idx_products_status (status),

    CONSTRAINT fk_products_vendor
        FOREIGN KEY (vendor_id)
        REFERENCES vendors(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT fk_products_booth
        FOREIGN KEY (booth_id)
        REFERENCES booths(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL
) ENGINE=InnoDB;


-- =========================================================
-- 21. BOOTH TRANSACTIONS
-- =========================================================

CREATE TABLE booth_transactions (
    id VARCHAR(36) NOT NULL,
    booth_id VARCHAR(36) NOT NULL,
    wallet_id VARCHAR(36) NOT NULL,
    wallet_transaction_id VARCHAR(36) NOT NULL,
    amount DECIMAL(15,2) NOT NULL,
    type ENUM(
        'PURCHASE',
        'REFUND'
    ) NOT NULL DEFAULT 'PURCHASE',
    status ENUM(
        'COMPLETED',
        'CANCELLED'
    ) NOT NULL DEFAULT 'COMPLETED',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    KEY idx_booth_transactions_booth_id (booth_id),
    KEY idx_booth_transactions_wallet_id (wallet_id),
    UNIQUE KEY uq_booth_transactions_wallet_transaction
        (wallet_transaction_id),

    CONSTRAINT fk_booth_transactions_booth
        FOREIGN KEY (booth_id)
        REFERENCES booths(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_booth_transactions_wallet
        FOREIGN KEY (wallet_id)
        REFERENCES wallets(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_booth_transactions_wallet_transaction
        FOREIGN KEY (wallet_transaction_id)
        REFERENCES wallet_transactions(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE=InnoDB;


-- =========================================================
-- 22. GATES
-- =========================================================

CREATE TABLE gates (
    id VARCHAR(36) NOT NULL,
    venue_id VARCHAR(36) NULL,
    event_id VARCHAR(36) NULL,
    vendor_id VARCHAR(36) NULL,
    name VARCHAR(100) NOT NULL,
    location VARCHAR(100) NULL,
    access_code VARCHAR(50) NULL,
    barcode_token VARCHAR(255) NULL,
    current_staff_name VARCHAR(100) NULL,
    staff_phone VARCHAR(50) NULL,
    current_location VARCHAR(150) NULL,
    status ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    KEY idx_gates_venue_id (venue_id),
    KEY idx_gates_event_id (event_id),
    KEY idx_gates_vendor_id (vendor_id),

    CONSTRAINT fk_gates_venue
        FOREIGN KEY (venue_id)
        REFERENCES venues(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT fk_gates_event
        FOREIGN KEY (event_id)
        REFERENCES events(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT fk_gates_vendor
        FOREIGN KEY (vendor_id)
        REFERENCES vendors(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE
) ENGINE=InnoDB;


-- =========================================================
-- 23. GATE DEVICES
-- =========================================================

CREATE TABLE gate_devices (
    id VARCHAR(36) NOT NULL,
    venue_id VARCHAR(36) NOT NULL,
    device_name VARCHAR(100) NOT NULL,
    device_type ENUM(
        'QR_SCANNER',
        'NFC'
    ) NOT NULL DEFAULT 'QR_SCANNER',
    status ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    KEY idx_gate_devices_venue_id (venue_id),

    CONSTRAINT fk_gate_devices_venue
        FOREIGN KEY (venue_id)
        REFERENCES venues(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE
) ENGINE=InnoDB;


-- =========================================================
-- 24. GATE LOGS
-- =========================================================

CREATE TABLE gate_logs (
    id VARCHAR(36) NOT NULL,
    ticket_id VARCHAR(36) NOT NULL,
    gate_device_id VARCHAR(36) NOT NULL,
    gate_id VARCHAR(36) NOT NULL,
    user_id VARCHAR(36) NULL,
    action ENUM(
        'SCAN_IN',
        'SCAN_OUT',
        'REJECT'
    ) NOT NULL,
    result ENUM(
        'SUCCESS',
        'FAILED',
        'INVALID'
    ) NOT NULL,
    scanned_at DATETIME NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    KEY idx_gate_logs_ticket_id (ticket_id),
    KEY idx_gate_logs_gate_device_id (gate_device_id),
    KEY idx_gate_logs_gate_id (gate_id),
    KEY idx_gate_logs_user_id (user_id),

    CONSTRAINT fk_gate_logs_ticket
        FOREIGN KEY (ticket_id)
        REFERENCES tickets(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_gate_logs_gate_device
        FOREIGN KEY (gate_device_id)
        REFERENCES gate_devices(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_gate_logs_gate
        FOREIGN KEY (gate_id)
        REFERENCES gates(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_gate_logs_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL
) ENGINE=InnoDB;


-- =========================================================
-- 25. OFFLINE SYNC LOGS
-- =========================================================

CREATE TABLE offline_sync_logs (
    id VARCHAR(36) NOT NULL,
    gate_device_id VARCHAR(36) NOT NULL,
    gate_log_id VARCHAR(36) NOT NULL,
    status ENUM(
        'SUCCESS',
        'DUPLICATE',
        'ANOMALY_DOUBLE_SCAN'
    ) NOT NULL,
    synced_at DATETIME NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    KEY idx_offline_sync_logs_gate_device_id (gate_device_id),
    KEY idx_offline_sync_logs_gate_log_id (gate_log_id),

    CONSTRAINT fk_offline_sync_logs_gate_device
        FOREIGN KEY (gate_device_id)
        REFERENCES gate_devices(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_offline_sync_logs_gate_log
        FOREIGN KEY (gate_log_id)
        REFERENCES gate_logs(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE=InnoDB;


-- =========================================================
-- 26. NOTIFICATIONS
-- =========================================================

CREATE TABLE notifications (
    id VARCHAR(36) NOT NULL,
    user_id VARCHAR(36) NOT NULL,
    type ENUM(
        'EMAIL',
        'SMS',
        'IN_APP',
        'WHATSAPP'
    ) NOT NULL,
    title VARCHAR(150) NOT NULL,
    message TEXT NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    KEY idx_notifications_user_id (user_id),

    CONSTRAINT fk_notifications_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE
) ENGINE=InnoDB;


-- =========================================================
-- 27. AUDIT LOGS
-- =========================================================

CREATE TABLE audit_logs (
    id VARCHAR(36) NOT NULL,
    user_id VARCHAR(36) NULL,
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50) NOT NULL,
    entity_id VARCHAR(36) NULL,
    description TEXT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    KEY idx_audit_logs_user_id (user_id),
    KEY idx_audit_logs_entity
        (entity_type, entity_id),

    CONSTRAINT fk_audit_logs_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL
) ENGINE=InnoDB;


-- =========================================================
-- 28. SUBSCRIPTIONS
-- =========================================================

CREATE TABLE subscriptions (
    id VARCHAR(36) NOT NULL,
    tenant_id VARCHAR(36) NOT NULL,
    plan ENUM(
        'BASIC',
        'PRO',
        'ENTERPRISE'
    ) NOT NULL DEFAULT 'BASIC',
    status ENUM(
        'ACTIVE',
        'PAST_DUE',
        'CANCELLED'
    ) NOT NULL DEFAULT 'ACTIVE',
    next_billing_date DATE NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    UNIQUE KEY uq_subscriptions_tenant_id (tenant_id),

    CONSTRAINT fk_subscriptions_tenant
        FOREIGN KEY (tenant_id)
        REFERENCES tenants(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE
) ENGINE=InnoDB;



-- =========================================================
-- 29. FAVORITES / WISHLISTS
-- =========================================================

CREATE TABLE favorites (
    id VARCHAR(36) NOT NULL,
    tenant_id VARCHAR(36) NOT NULL,
    user_id VARCHAR(36) NOT NULL,
    event_id VARCHAR(36) NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    UNIQUE KEY uk_user_event_favorite (user_id, event_id),
    KEY idx_favorite_tenant (tenant_id),
    KEY idx_favorite_user (user_id),
    KEY idx_favorite_event (event_id),

    CONSTRAINT fk_favorites_tenant
        FOREIGN KEY (tenant_id)
        REFERENCES tenants(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT fk_favorites_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT fk_favorites_event
        FOREIGN KEY (event_id)
        REFERENCES events(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE
) ENGINE=InnoDB;


-- =========================================================
-- 29. EVENT PAYOUTS (Organizer Settlement)
-- =========================================================

CREATE TABLE event_payouts (
    id VARCHAR(36) NOT NULL,
    tenant_id VARCHAR(36) NOT NULL,
    organizer_id VARCHAR(36) NOT NULL,
    event_id VARCHAR(36) NOT NULL,
    amount DECIMAL(15,2) NOT NULL,
    destination_bank VARCHAR(50) NOT NULL,
    destination_account VARCHAR(50) NOT NULL,
    status ENUM('PENDING', 'APPROVED', 'FAILED') NOT NULL DEFAULT 'PENDING',
    notes TEXT NULL,
    requested_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    processed_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    KEY idx_event_payouts_tenant (tenant_id),
    KEY idx_event_payouts_organizer (organizer_id),
    KEY idx_event_payouts_event (event_id),

    CONSTRAINT fk_event_payouts_tenant
        FOREIGN KEY (tenant_id)
        REFERENCES tenants(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT fk_event_payouts_organizer
        FOREIGN KEY (organizer_id)
        REFERENCES organizers(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT fk_event_payouts_event
        FOREIGN KEY (event_id)
        REFERENCES events(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE
) ENGINE=InnoDB;


-- =========================================================
-- DONE
-- =========================================================