-- ============================================================
-- Smart Canteen - College Snacks Pre-Booking & Billing System
-- Database Schema (MySQL Compatible)
-- ============================================================

CREATE DATABASE IF NOT EXISTS smart_canteen;
USE smart_canteen;

-- 1. Students Table
CREATE TABLE IF NOT EXISTS students (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    department VARCHAR(100) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Admin Users Table
CREATE TABLE IF NOT EXISTS admins (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Snacks Menu Table
CREATE TABLE IF NOT EXISTS snacks (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    category VARCHAR(50) NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    description TEXT,
    image_url TEXT,
    stock INT NOT NULL DEFAULT 0,
    is_available TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 4. Orders (Pre-Bookings) Table
CREATE TABLE IF NOT EXISTS orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    booking_id VARCHAR(50) NOT NULL UNIQUE,
    student_id VARCHAR(50) NOT NULL,
    total_amount DECIMAL(10, 2) NOT NULL,
    payment_method VARCHAR(50) NOT NULL DEFAULT 'Cash at Canteen Counter',
    payment_status ENUM('Pending', 'Paid') NOT NULL DEFAULT 'Pending',
    order_status ENUM('Pending Payment', 'Preparing', 'Ready for Pickup', 'Completed', 'Cancelled') NOT NULL DEFAULT 'Pending Payment',
    cash_received_by VARCHAR(50) DEFAULT NULL,
    paid_at DATETIME DEFAULT NULL,
    completed_at DATETIME DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_booking_id (booking_id),
    INDEX idx_student_id (student_id),
    INDEX idx_payment_status (payment_status),
    INDEX idx_order_status (order_status),
    FOREIGN KEY (student_id) REFERENCES students(student_id) ON DELETE CASCADE
);

-- 5. Order Items Table
CREATE TABLE IF NOT EXISTS order_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    booking_id VARCHAR(50) NOT NULL,
    snack_id INT NOT NULL,
    snack_name VARCHAR(100) NOT NULL,
    quantity INT NOT NULL,
    unit_price DECIMAL(10, 2) NOT NULL,
    subtotal DECIMAL(10, 2) NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (snack_id) REFERENCES snacks(id) ON DELETE RESTRICT
);

-- ============================================================
-- Seed Sample Data
-- ============================================================

-- Default Admin: username 'admin', password 'admin123' (SHA-256)
INSERT INTO admins (username, name, password_hash)
VALUES ('admin', 'Canteen Admin Manager', 'a665a45920422f9d417e4867efdc4fb8a04a1f3fff1fa07e998e86f7f7a27ae3')
ON DUPLICATE KEY UPDATE name=VALUES(name);

-- Sample Students: password 'student123'
INSERT INTO students (student_id, name, department, password_hash)
VALUES 
('STU101', 'Rahul Sharma', 'Computer Science & Engineering', 'f8888b64e0380f3b4685ab5542861c20173252579dfd3e5b4a625ad7a683ec02'),
('STU102', 'Priya Patel', 'Electronics & Communication', 'f8888b64e0380f3b4685ab5542861c20173252579dfd3e5b4a625ad7a683ec02'),
('STU103', 'Ananya Verma', 'Information Technology', 'f8888b64e0380f3b4685ab5542861c20173252579dfd3e5b4a625ad7a683ec02')
ON DUPLICATE KEY UPDATE name=VALUES(name);

-- Default Snacks Menu as requested
INSERT INTO snacks (name, category, price, description, image_url, stock, is_available)
VALUES
('Samosa', 'Hot Snacks', 15.00, 'Crispy golden pastry stuffed with spiced potato and peas, served with mint chutney.', 'assets/samosa.jpg', 50, 1),
('Veg Puff', 'Bakery', 20.00, 'Flaky layered puff pastry with savory mixed vegetable filling.', 'assets/veg_puff.jpg', 40, 1),
('Egg Puff', 'Bakery', 25.00, 'Crispy warm baked puff with seasoned boiled egg and pepper masala.', 'assets/egg_puff.jpg', 35, 1),
('Sandwich', 'Quick Bites', 40.00, 'Freshly grilled vegetable and cheese sandwich seasoned with Italian herbs.', 'assets/sandwich.jpg', 30, 1),
('French Fries', 'Quick Bites', 40.00, 'Golden crispy salted potato fries served with creamy mayo and ketchup.', 'assets/french_fries.jpg', 45, 1),
('Tea', 'Beverages', 10.00, 'Freshly brewed aromatic hot tea with ginger and cardamom flavor.', 'assets/tea.jpg', 100, 1),
('Coffee', 'Beverages', 15.00, 'Authentic hot South Indian filter coffee with rich frothy milk.', 'assets/coffee.jpg', 80, 1),
('Juice', 'Beverages', 25.00, 'Freshly squeezed chilled citrus fruit juice loaded with vitamin C.', 'assets/juice.jpg', 50, 1),
('Paneer Roll', 'Hot Snacks', 45.00, 'Soft grilled flatbread wrap filled with spiced paneer tikka & crisp onions.', 'assets/paneer_roll.jpg', 25, 1),
('Masala Dosa', 'Hot Snacks', 35.00, 'Crispy golden crepe stuffed with mild potato masala, served with coconut chutney.', 'assets/masala_dosa.jpg', 30, 1)
ON DUPLICATE KEY UPDATE price=VALUES(price);
