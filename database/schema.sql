CREATE DATABASE IF NOT EXISTS kampusmart_sbd
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE kampusmart_sbd;

-- 1. Tabel Master: Kategori
CREATE TABLE categories (
  category_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  category_name VARCHAR(80) NOT NULL UNIQUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. Tabel Master: Produk (minimal 3.000 baris di generator)
CREATE TABLE products (
  product_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  category_id INT UNSIGNED NOT NULL,
  sku VARCHAR(32) NOT NULL UNIQUE,
  product_name VARCHAR(140) NOT NULL,
  price DECIMAL(12,2) NOT NULL CHECK (price > 0),
  stock INT NOT NULL DEFAULT 0 CHECK (stock >= 0),
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_products_category
    FOREIGN KEY (category_id) REFERENCES categories(category_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  INDEX idx_products_name_price (product_name, price),
  INDEX idx_products_category (category_id)
) ENGINE=InnoDB;

-- 3. Tabel Master: Pengguna Aplikasi (role: admin, operator, manajer)
CREATE TABLE users (
  user_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(60) NOT NULL UNIQUE,
  full_name VARCHAR(120) NOT NULL,
  phone_encrypted VARBINARY(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin', 'operator', 'manajer') NOT NULL DEFAULT 'operator',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_users_role (role)
) ENGINE=InnoDB;

-- 4. Tabel Transaksi Header: Orders (minimal 5.000 baris di generator)
CREATE TABLE orders (
  order_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  order_code VARCHAR(32) NOT NULL UNIQUE,
  total_amount DECIMAL(14,2) NOT NULL CHECK (total_amount >= 0),
  status ENUM('PAID', 'CANCELLED') NOT NULL DEFAULT 'PAID',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_orders_user
    FOREIGN KEY (user_id) REFERENCES users(user_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  INDEX idx_orders_created_status (created_at, status),
  INDEX idx_orders_user (user_id)
) ENGINE=InnoDB;

-- 5. Tabel Transaksi Besar: Order Items (>= 1.000.000 baris)
CREATE TABLE order_items (
  order_item_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id BIGINT UNSIGNED NOT NULL,
  product_id INT UNSIGNED NOT NULL,
  quantity INT UNSIGNED NOT NULL CHECK (quantity > 0),
  unit_price DECIMAL(12,2) NOT NULL CHECK (unit_price > 0),
  subtotal DECIMAL(14,2) GENERATED ALWAYS AS (quantity * unit_price) STORED,
  ordered_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_items_order
    FOREIGN KEY (order_id) REFERENCES orders(order_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_items_product
    FOREIGN KEY (product_id) REFERENCES products(product_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  INDEX idx_items_ordered_product (ordered_at, product_id),
  INDEX idx_items_product_subtotal (product_id, subtotal),
  INDEX idx_items_order (order_id)
) ENGINE=InnoDB;

-- 6. Tabel Audit Log (Tahap 6.9)
CREATE TABLE audit_logs (
  audit_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  actor_user VARCHAR(100) NOT NULL,
  action_type VARCHAR(32) NOT NULL,
  target_table VARCHAR(64) NOT NULL,
  target_id VARCHAR(64) NOT NULL,
  detail JSON NULL,
  logged_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_logged (logged_at)
) ENGINE=InnoDB;

-- Trigger Audit saat stok produk berubah
DELIMITER $$
CREATE TRIGGER trg_products_after_update
AFTER UPDATE ON products
FOR EACH ROW
BEGIN
  IF OLD.stock <> NEW.stock OR OLD.price <> NEW.price THEN
    INSERT INTO audit_logs (actor_user, action_type, target_table, target_id, detail)
    VALUES (
      CURRENT_USER(),
      'UPDATE_PRODUCT',
      'products',
      CAST(NEW.product_id AS CHAR),
      JSON_OBJECT(
        'old_stock', OLD.stock,
        'new_stock', NEW.stock,
        'old_price', OLD.price,
        'new_price', NEW.price
      )
    );
  END IF;
END$$
DELIMITER ;

-- View ringkas untuk menyembunyikan kolom sensitif (phone_encrypted & password_hash)
CREATE OR REPLACE VIEW v_users_safe AS
SELECT user_id, username, full_name, role, is_active, created_at
FROM users;

-- View laporan bulanan (Tahap 3.1)
CREATE OR REPLACE VIEW v_monthly_sales AS
SELECT
  DATE_FORMAT(o.created_at, '%Y-%m') AS bulan,
  COUNT(DISTINCT o.order_id) AS total_transaksi,
  COALESCE(SUM(o.total_amount), 0) AS total_pendapatan
FROM orders o
WHERE o.status = 'PAID'
GROUP BY DATE_FORMAT(o.created_at, '%Y-%m')
ORDER BY bulan DESC;