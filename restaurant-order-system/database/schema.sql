-- ============================================================
-- Restaurant Order Management System
-- Database Schema (MySQL / phpMyAdmin ready)
-- ============================================================

CREATE DATABASE IF NOT EXISTS restaurant_orders
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE restaurant_orders;

-- ------------------------------------------------------------
-- Table: customers
-- ------------------------------------------------------------
CREATE TABLE customers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) DEFAULT NULL,
    phone VARCHAR(20) DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- Table: menu_items
-- ------------------------------------------------------------
CREATE TABLE menu_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description VARCHAR(255) DEFAULT NULL,
    price DECIMAL(10,2) NOT NULL,
    category VARCHAR(50) NOT NULL,
    is_available TINYINT(1) DEFAULT 1
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- Table: orders
-- ------------------------------------------------------------
CREATE TABLE orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    customer_id INT NOT NULL,
    table_number INT NOT NULL,
    total_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
    status ENUM('Pending','Preparing','Served','Completed') NOT NULL DEFAULT 'Pending',
    special_instructions VARCHAR(255) DEFAULT NULL,
    order_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_orders_customer
        FOREIGN KEY (customer_id) REFERENCES customers(id)
        ON DELETE CASCADE
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- Table: order_items (junction table: orders <-> menu_items)
-- ------------------------------------------------------------
CREATE TABLE order_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    menu_item_id INT NOT NULL,
    quantity INT NOT NULL DEFAULT 1,
    subtotal DECIMAL(10,2) NOT NULL,
    CONSTRAINT fk_orderitems_order
        FOREIGN KEY (order_id) REFERENCES orders(id)
        ON DELETE CASCADE,
    CONSTRAINT fk_orderitems_menuitem
        FOREIGN KEY (menu_item_id) REFERENCES menu_items(id)
        ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- Sample data: menu_items (at least 5 required)
-- ------------------------------------------------------------
INSERT INTO menu_items (name, description, price, category) VALUES
('Classic Beef Burger', 'Grilled beef patty with lettuce, tomato, cheese', 189.00, 'Main Course'),
('Margherita Pizza', 'Fresh mozzarella, basil, tomato sauce', 249.00, 'Main Course'),
('Caesar Salad', 'Romaine lettuce, parmesan, croutons, caesar dressing', 145.00, 'Appetizer'),
('Chicken Adobo', 'Traditional Filipino braised chicken', 165.00, 'Main Course'),
('Spaghetti Carbonara', 'Creamy pasta with bacon and parmesan', 175.00, 'Main Course'),
('Iced Tea', 'House-brewed iced tea, refillable', 55.00, 'Beverage'),
('Chocolate Lava Cake', 'Warm chocolate cake with molten center', 95.00, 'Dessert'),
('Garlic Bread', 'Toasted baguette with garlic butter', 75.00, 'Appetizer');

-- ------------------------------------------------------------
-- Sample data: a demo customer + order (optional, for testing)
-- ------------------------------------------------------------
INSERT INTO customers (name, email, phone) VALUES
('Juan Dela Cruz', 'juan@example.com', '09171234567');

INSERT INTO orders (customer_id, table_number, total_amount, status, special_instructions) VALUES
(1, 5, 378.00, 'Pending', 'No onions please');

INSERT INTO order_items (order_id, menu_item_id, quantity, subtotal) VALUES
(1, 1, 2, 378.00);
