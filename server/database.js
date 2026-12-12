/**
 * Smart Canteen Database Manager
 * Uses Node.js 22 built-in 'node:sqlite' DatabaseSync for zero-config persistence.
 * Also generates/maintains data matching schema.sql.
 */

const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const dbPath = process.env.DB_PATH
  ? path.resolve(process.env.DB_PATH)
  : path.join(__dirname, 'canteen.db');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });
const db = new DatabaseSync(dbPath);

// Enable WAL mode and foreign keys for performance and integrity
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}

function initDatabase() {
  // 1. Students Table
  db.exec(`
    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      department TEXT NOT NULL,
      dob TEXT DEFAULT NULL,
      occupation TEXT DEFAULT 'Student',
      photo_url TEXT DEFAULT NULL,
      password_hash TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // 2. Admins Table
  db.exec(`
    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      dob TEXT DEFAULT NULL,
      occupation TEXT DEFAULT 'Canteen Manager',
      photo_url TEXT DEFAULT NULL,
      password_hash TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // 3. Snacks Table
  db.exec(`
    CREATE TABLE IF NOT EXISTS snacks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      price REAL NOT NULL,
      description TEXT,
      image_url TEXT,
      stock INTEGER NOT NULL DEFAULT 0,
      is_available INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // 4. Orders Table
  db.exec(`
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_id TEXT NOT NULL UNIQUE,
      student_id TEXT NOT NULL,
      total_amount REAL NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'Cash at Canteen Counter',
      payment_status TEXT NOT NULL DEFAULT 'Pending',
      order_status TEXT NOT NULL DEFAULT 'Pending Payment',
      cash_received_by TEXT DEFAULT NULL,
      paid_at DATETIME DEFAULT NULL,
      completed_at DATETIME DEFAULT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      expires_at DATETIME DEFAULT NULL,
      FOREIGN KEY (student_id) REFERENCES students(student_id)
    );
  `);

  // 5. Order Items Table
  db.exec(`
    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      booking_id TEXT NOT NULL,
      snack_id INTEGER NOT NULL,
      snack_name TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      unit_price REAL NOT NULL,
      subtotal REAL NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );
  `);

  seedDefaultData();
}

function seedDefaultData() {
  // Check admin
  const adminCheck = db.prepare('SELECT COUNT(*) as count FROM admins').get();
  if (adminCheck.count === 0) {
    const adminPass = hashPassword('admin123');
    db.prepare(`
      INSERT INTO admins (username, name, password_hash)
      VALUES (?, ?, ?)
    `).run('admin', 'Canteen Admin Manager', adminPass);
  }

  // Check students
  const studentCheck = db.prepare('SELECT COUNT(*) as count FROM students').get();
  if (studentCheck.count === 0) {
    const studentPass = hashPassword('student123');
    const insertStudent = db.prepare(`
      INSERT INTO students (student_id, name, department, password_hash)
      VALUES (?, ?, ?, ?)
    `);

    insertStudent.run('STU101', 'Rahul Sharma', 'Computer Science & Engineering', studentPass);
    insertStudent.run('STU102', 'Priya Patel', 'Electronics & Communication', studentPass);
    insertStudent.run('STU103', 'Ananya Verma', 'Information Technology', studentPass);
  }

  // Check snacks
  const snacksCheck = db.prepare('SELECT COUNT(*) as count FROM snacks').get();
  if (snacksCheck.count === 0) {
    const insertSnack = db.prepare(`
      INSERT INTO snacks (name, category, price, description, image_url, stock, is_available)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const sampleSnacks = [
      ['Samosa', 'Hot Snacks', 15.00, 'Crispy golden triangular pastry filled with spiced potatoes and peas, served with mint chutney.', 'assets/samosa.jpg', 50, 1],
      ['Veg Puff', 'Bakery', 20.00, 'Flaky golden baked puff pastry layered with seasoned mixed vegetables.', 'assets/veg_puff.jpg', 40, 1],
      ['Egg Puff', 'Bakery', 25.00, 'Crispy fresh puff pastry baked with spiced boiled egg and aromatic pepper masala.', 'assets/egg_puff.jpg', 35, 1],
      ['Sandwich', 'Quick Bites', 40.00, 'Toasted grilled sandwich layered with fresh cucumber, tomato, cheese slice & herbs.', 'assets/sandwich.svg', 30, 1],
      ['French Fries', 'Quick Bites', 40.00, 'Crispy salted golden potato french fries with creamy mayo and chili dip.', 'assets/french_fries.svg', 45, 1],
      ['Tea', 'Beverages', 10.00, 'Freshly boiled authentic milk tea infused with crushed ginger and aromatic cardamom.', 'assets/tea.jpg', 100, 1],
      ['Coffee', 'Beverages', 15.00, 'Freshly brewed aromatic South Indian hot filter coffee with frothy milk.', 'assets/coffee.jpg', 80, 1],
      ['Juice', 'Beverages', 25.00, 'Chilled fresh seasonal fruit juice with zero artificial preservatives.', 'assets/juice.svg', 50, 1],
      ['Paneer Roll', 'Hot Snacks', 45.00, 'Soft grilled tortilla roll packed with marinated spiced paneer cubes and crunchy onions.', 'assets/paneer_roll.svg', 25, 1],
      ['Masala Dosa', 'Hot Snacks', 35.00, 'Crispy South Indian savory rice crepe stuffed with mild potato masala & coconut chutney.', 'assets/masala_dosa.svg', 30, 1]
    ];

    for (const snack of sampleSnacks) {
      insertSnack.run(...snack);
    }
  }

  // Check sample order for demo testing
  const ordersCheck = db.prepare('SELECT COUNT(*) as count FROM orders').get();
  if (ordersCheck.count === 0) {
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    
    // Sample 1: Completed Order (Paid + Completed)
    createSampleOrder(`SC-${today}-1001`, 'STU101', [
      { id: 1, name: 'Samosa', qty: 2, price: 15.00 },
      { id: 6, name: 'Tea', qty: 2, price: 10.00 }
    ], 'Paid', 'Completed', 'admin', new Date(Date.now() - 3600000).toISOString(), new Date(Date.now() - 1800000).toISOString());

    // Sample 2: Ready for Pickup (Paid + Ready)
    createSampleOrder(`SC-${today}-1002`, 'STU102', [
      { id: 4, name: 'Sandwich', qty: 1, price: 40.00 },
      { id: 7, name: 'Coffee', qty: 1, price: 15.00 }
    ], 'Paid', 'Ready for Pickup', 'admin', new Date(Date.now() - 900000).toISOString(), null);

    // Sample 3: Pending Cash Payment (Pending + Pending Payment)
    createSampleOrder(`SC-${today}-1003`, 'STU103', [
      { id: 2, name: 'Veg Puff', qty: 2, price: 20.00 },
      { id: 8, name: 'Juice', qty: 1, price: 25.00 }
    ], 'Pending', 'Pending Payment', null, null, null);
  }
}

function createSampleOrder(bookingId, studentId, items, paymentStatus, orderStatus, cashReceivedBy, paidAt, completedAt) {
  const totalAmount = items.reduce((sum, item) => sum + (item.price * item.qty), 0);
  
  const orderRes = db.prepare(`
    INSERT INTO orders (booking_id, student_id, total_amount, payment_method, payment_status, order_status, cash_received_by, paid_at, completed_at, created_at, expires_at)
    VALUES (?, ?, ?, 'Cash at Canteen Counter', ?, ?, ?, ?, ?, datetime('now'), datetime('now', '+1 hour'))
  `).run(bookingId, studentId, totalAmount, paymentStatus, orderStatus, cashReceivedBy, paidAt, completedAt);

  const orderId = orderRes.lastInsertRowid;

  const insertItem = db.prepare(`
    INSERT INTO order_items (order_id, booking_id, snack_id, snack_name, quantity, unit_price, subtotal)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  for (const it of items) {
    insertItem.run(orderId, bookingId, it.id, it.name, it.qty, it.price, it.qty * it.price);
  }
}

// -------------------------------------------------------------
// Database Operations Helper Functions
// -------------------------------------------------------------

// Student Functions
function registerStudent(studentId, name, department, password, dob = null, occupation = 'Student', photoUrl = null) {
  const existing = db.prepare('SELECT id FROM students WHERE student_id = ?').get(studentId);
  if (existing) {
    throw new Error('Student ID already registered. Please login.');
  }

  const hash = hashPassword(password);
  const res = db.prepare(`
    INSERT INTO students (student_id, name, department, dob, occupation, photo_url, password_hash)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(studentId, name, department, dob || '2004-05-15', occupation || 'Student', photoUrl || null, hash);

  return { id: res.lastInsertRowid, student_id: studentId, name, department, dob: dob || '2004-05-15', occupation: occupation || 'Student', photo_url: photoUrl };
}

function loginStudent(studentId, password) {
  const hash = hashPassword(password);
  const student = db.prepare(`
    SELECT id, student_id, name, department, dob, occupation, photo_url, password_hash
    FROM students
    WHERE student_id = ?
  `).get(studentId);

  if (!student || student.password_hash !== hash) {
    throw new Error('Invalid Student ID or password.');
  }

  return {
    id: student.id,
    student_id: student.student_id,
    name: student.name,
    department: student.department,
    dob: student.dob || '2004-05-15',
    occupation: student.occupation || 'Student',
    photo_url: student.photo_url || null
  };
}

function updateStudentProfile(studentId, data) {
  const { name, department, dob, occupation, photo_url } = data;
  db.prepare(`
    UPDATE students
    SET name = COALESCE(?, name),
        department = COALESCE(?, department),
        dob = COALESCE(?, dob),
        occupation = COALESCE(?, occupation),
        photo_url = COALESCE(?, photo_url)
    WHERE student_id = ?
  `).run(name, department, dob, occupation, photo_url, studentId);

  return getStudentProfile(studentId);
}

function getStudentProfile(studentId) {
  return db.prepare(`
    SELECT id, student_id, name, department, dob, occupation, photo_url, created_at
    FROM students
    WHERE student_id = ?
  `).get(studentId);
}

function getAllStudents() {
  return db.prepare(`
    SELECT s.id, s.student_id, s.name, s.department, s.dob, s.occupation, s.photo_url, s.created_at,
           COUNT(o.id) as total_orders,
           COALESCE(SUM(CASE WHEN o.payment_status = 'Paid' THEN o.total_amount ELSE 0 END), 0) as total_spent
    FROM students s
    LEFT JOIN orders o ON s.student_id = o.student_id
    GROUP BY s.id
    ORDER BY s.id DESC
  `).all();
}

// Admin Functions
function loginAdmin(username, password) {
  const hash = hashPassword(password);
  const admin = db.prepare(`
    SELECT id, username, name, dob, occupation, photo_url, password_hash
    FROM admins
    WHERE username = ?
  `).get(username);

  if (!admin || admin.password_hash !== hash) {
    throw new Error('Invalid Admin username or password.');
  }

  return {
    id: admin.id,
    username: admin.username,
    name: admin.name,
    dob: admin.dob || '1990-08-20',
    occupation: admin.occupation || 'Canteen Manager',
    photo_url: admin.photo_url || null
  };
}

function updateAdminProfile(username, data) {
  const { name, dob, occupation, photo_url } = data;
  db.prepare(`
    UPDATE admins
    SET name = COALESCE(?, name),
        dob = COALESCE(?, dob),
        occupation = COALESCE(?, occupation),
        photo_url = COALESCE(?, photo_url)
    WHERE username = ?
  `).run(name, dob, occupation, photo_url, username);

  return db.prepare(`SELECT id, username, name, dob, occupation, photo_url FROM admins WHERE username = ?`).get(username);
}

// Snacks CRUD
function getAllSnacks(includeUnavailable = true) {
  if (includeUnavailable) {
    return db.prepare('SELECT * FROM snacks ORDER BY category ASC, id ASC').all();
  }
  return db.prepare('SELECT * FROM snacks WHERE is_available = 1 AND stock > 0 ORDER BY category ASC, id ASC').all();
}

function getSnackById(id) {
  return db.prepare('SELECT * FROM snacks WHERE id = ?').get(id);
}

function addSnack(data) {
  const { name, category, price, description, image_url, stock, is_available } = data;
  const res = db.prepare(`
    INSERT INTO snacks (name, category, price, description, image_url, stock, is_available)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(name, category || 'Hot Snacks', parseFloat(price), description || '', image_url || 'assets/default_snack.svg', parseInt(stock, 10) || 0, is_available ? 1 : 0);

  return getSnackById(res.lastInsertRowid);
}

function updateSnack(id, data) {
  const { name, category, price, description, image_url, stock, is_available } = data;
  db.prepare(`
    UPDATE snacks
    SET name = ?, category = ?, price = ?, description = ?, image_url = ?, stock = ?, is_available = ?
    WHERE id = ?
  `).run(name, category, parseFloat(price), description, image_url, parseInt(stock, 10), is_available ? 1 : 0, id);

  return getSnackById(id);
}

function updateSnackStock(id, newStock) {
  db.prepare(`
    UPDATE snacks
    SET stock = ?, is_available = CASE WHEN ? > 0 THEN 1 ELSE 0 END
    WHERE id = ?
  `).run(parseInt(newStock, 10), parseInt(newStock, 10), id);

  return getSnackById(id);
}

function deleteSnack(id) {
  // Check if snack has been ordered before
  const ordered = db.prepare('SELECT COUNT(*) as count FROM order_items WHERE snack_id = ?').get(id);
  if (ordered.count > 0) {
    // Soft delete: mark unavailable and 0 stock to preserve billing history integrity
    db.prepare('UPDATE snacks SET is_available = 0, stock = 0 WHERE id = ?').run(id);
    return { success: true, softDeleted: true, message: 'Snack archived (referenced in past orders).' };
  } else {
    db.prepare('DELETE FROM snacks WHERE id = ?').run(id);
    return { success: true, softDeleted: false, message: 'Snack removed successfully.' };
  }
}

// Order & Booking Functions
function generateUniqueBookingId() {
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const dd = String(today.getDate()).padStart(2, '0');
  const dateStr = `${yyyy}${mm}${dd}`;

  for (let attempts = 0; attempts < 10; attempts++) {
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const bookingId = `SC-${dateStr}-${randomSuffix}`;
    const exists = db.prepare('SELECT id FROM orders WHERE booking_id = ?').get(bookingId);
    if (!exists) return bookingId;
  }

  return `SC-${dateStr}-${Date.now().toString().slice(-4)}`;
}

function createPreBooking(studentId, items) {
  if (!items || items.length === 0) {
    throw new Error('Cart cannot be empty.');
  }

  // Validate student exists
  const student = db.prepare('SELECT student_id, name, department FROM students WHERE student_id = ?').get(studentId);
  if (!student) {
    throw new Error('Student account not found.');
  }

  // Validate stock for all items
  const itemsToBook = [];
  let calculatedTotal = 0;

  for (const item of items) {
    const snack = db.prepare('SELECT * FROM snacks WHERE id = ?').get(item.snackId);
    if (!snack) {
      throw new Error(`Item ID #${item.snackId} not found.`);
    }
    if (snack.is_available === 0 || snack.stock < item.quantity) {
      throw new Error(`Insufficient stock for "${snack.name}". Available: ${snack.stock}, Requested: ${item.quantity}`);
    }

    const subtotal = snack.price * item.quantity;
    calculatedTotal += subtotal;

    itemsToBook.push({
      snackId: snack.id,
      name: snack.name,
      quantity: item.quantity,
      unitPrice: snack.price,
      subtotal: subtotal
    });
  }

  const bookingId = generateUniqueBookingId();

  // Deduct stock for booked items
  const updateStockStmt = db.prepare(`
    UPDATE snacks
    SET stock = stock - ?,
        is_available = CASE WHEN stock - ? <= 0 THEN 0 ELSE 1 END
    WHERE id = ?
  `);

  for (const item of itemsToBook) {
    updateStockStmt.run(item.quantity, item.quantity, item.snackId);
  }

  // Insert order (with 1-hour expiry from creation time)
  const orderRes = db.prepare(`
    INSERT INTO orders (booking_id, student_id, total_amount, payment_method, payment_status, order_status, created_at, expires_at)
    VALUES (?, ?, ?, 'Cash at Canteen Counter', 'Pending', 'Pending Payment', datetime('now'), datetime('now', '+1 hour'))
  `).run(bookingId, studentId, calculatedTotal);

  const orderId = orderRes.lastInsertRowid;

  // Insert order items
  const insertItem = db.prepare(`
    INSERT INTO order_items (order_id, booking_id, snack_id, snack_name, quantity, unit_price, subtotal)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  for (const item of itemsToBook) {
    insertItem.run(orderId, bookingId, item.snackId, item.name, item.quantity, item.unitPrice, item.subtotal);
  }

  return getOrderDetails(bookingId);
}

function getOrderDetails(bookingId) {
  const order = db.prepare(`
    SELECT o.*, s.name as student_name, s.department as student_dept
    FROM orders o
    JOIN students s ON o.student_id = s.student_id
    WHERE o.booking_id = ?
  `).get(bookingId);

  if (!order) return null;

  const items = db.prepare(`
    SELECT snack_id, snack_name, quantity, unit_price, subtotal
    FROM order_items
    WHERE booking_id = ?
  `).all(bookingId);

  return {
    ...order,
    items
  };
}

function getStudentOrders(studentId) {
  const orders = db.prepare(`
    SELECT o.*, s.name as student_name, s.department as student_dept
    FROM orders o
    JOIN students s ON o.student_id = s.student_id
    WHERE o.student_id = ?
    ORDER BY o.id DESC
  `).all(studentId);

  return orders.map(order => {
    const items = db.prepare(`
      SELECT snack_id, snack_name, quantity, unit_price, subtotal
      FROM order_items
      WHERE booking_id = ?
    `).all(order.booking_id);

    return {
      ...order,
      items
    };
  });
}

function getAllOrders(filters = {}) {
  let sql = `
    SELECT o.*, s.name as student_name, s.department as student_dept
    FROM orders o
    JOIN students s ON o.student_id = s.student_id
    WHERE 1=1
  `;
  const params = [];

  if (filters.payment_status && filters.payment_status !== 'all') {
    sql += ` AND o.payment_status = ?`;
    params.push(filters.payment_status);
  }

  if (filters.order_status && filters.order_status !== 'all') {
    sql += ` AND o.order_status = ?`;
    params.push(filters.order_status);
  }

  if (filters.search) {
    sql += ` AND (o.booking_id LIKE ? OR o.student_id LIKE ? OR s.name LIKE ?)`;
    const searchParam = `%${filters.search}%`;
    params.push(searchParam, searchParam, searchParam);
  }

  sql += ` ORDER BY o.id DESC`;

  const orders = db.prepare(sql).all(...params);

  return orders.map(order => {
    const items = db.prepare(`
      SELECT snack_id, snack_name, quantity, unit_price, subtotal
      FROM order_items
      WHERE booking_id = ?
    `).all(order.booking_id);

    return {
      ...order,
      items
    };
  });
}

function verifyCashPayment(bookingId, adminUsername = 'admin') {
  const order = db.prepare('SELECT * FROM orders WHERE booking_id = ?').get(bookingId);
  if (!order) {
    throw new Error('Order not found with Booking ID: ' + bookingId);
  }

  if (order.payment_status === 'Paid') {
    return { order: getOrderDetails(bookingId), alreadyPaid: true, message: 'Payment was already verified.' };
  }

  db.prepare(`
    UPDATE orders
    SET payment_status = 'Paid',
        order_status = CASE WHEN order_status = 'Pending Payment' THEN 'Preparing' ELSE order_status END,
        cash_received_by = ?,
        paid_at = datetime('now')
    WHERE booking_id = ?
  `).run(adminUsername, bookingId);

  return {
    order: getOrderDetails(bookingId),
    alreadyPaid: false,
    message: 'Cash payment verified successfully! Digital bill is now ready.'
  };
}

function updateOrderStatus(bookingId, newStatus) {
  const validStatuses = ['Pending Payment', 'Preparing', 'Ready for Pickup', 'Completed', 'Cancelled'];
  if (!validStatuses.includes(newStatus)) {
    throw new Error('Invalid order status.');
  }

  const order = db.prepare('SELECT * FROM orders WHERE booking_id = ?').get(bookingId);
  if (!order) {
    throw new Error('Order not found.');
  }

  // Safety check: Cannot mark order as Ready for Pickup or Completed if payment is still Pending!
  if ((newStatus === 'Ready for Pickup' || newStatus === 'Completed') && order.payment_status !== 'Paid') {
    throw new Error(`Cannot set order to "${newStatus}" while payment status is still Pending! Collect cash first.`);
  }

  let completedAtUpdate = '';
  if (newStatus === 'Completed') {
    completedAtUpdate = `, completed_at = datetime('now')`;
  }

  db.prepare(`
    UPDATE orders
    SET order_status = ? ${completedAtUpdate}
    WHERE booking_id = ?
  `).run(newStatus, bookingId);

  // If order was cancelled, restore inventory
  if (newStatus === 'Cancelled' && order.order_status !== 'Cancelled') {
    const items = db.prepare('SELECT snack_id, quantity FROM order_items WHERE booking_id = ?').all(bookingId);
    for (const item of items) {
      db.prepare(`
        UPDATE snacks
        SET stock = stock + ?, is_available = 1
        WHERE id = ?
      `).run(item.quantity, item.snack_id);
    }
  }

  return getOrderDetails(bookingId);
}

// Reports & Statistics
function getDailyReports() {
  const todayDate = new Date().toISOString().slice(0, 10);

  // Daily totals
  const todayStats = db.prepare(`
    SELECT 
      COUNT(*) as total_orders,
      COALESCE(SUM(total_amount), 0) as total_revenue_potential,
      COALESCE(SUM(CASE WHEN payment_status = 'Paid' THEN total_amount ELSE 0 END), 0) as total_paid_revenue,
      COALESCE(SUM(CASE WHEN payment_status = 'Pending' THEN total_amount ELSE 0 END), 0) as total_pending_cash,
      COALESCE(SUM(CASE WHEN payment_status = 'Paid' THEN 1 ELSE 0 END), 0) as paid_orders_count,
      COALESCE(SUM(CASE WHEN payment_status = 'Pending' THEN 1 ELSE 0 END), 0) as pending_orders_count,
      COALESCE(SUM(CASE WHEN order_status = 'Completed' THEN 1 ELSE 0 END), 0) as completed_orders_count
    FROM orders
    WHERE date(created_at) = date('now')
  `).get();

  // All-time totals
  const allTimeStats = db.prepare(`
    SELECT 
      COUNT(*) as total_orders,
      COALESCE(SUM(CASE WHEN payment_status = 'Paid' THEN total_amount ELSE 0 END), 0) as total_paid_revenue,
      COALESCE(SUM(CASE WHEN payment_status = 'Pending' THEN total_amount ELSE 0 END), 0) as total_pending_cash,
      COALESCE(SUM(CASE WHEN payment_status = 'Paid' THEN 1 ELSE 0 END), 0) as paid_orders_count
    FROM orders
  `).get();

  // Top selling snacks
  const topSnacks = db.prepare(`
    SELECT 
      oi.snack_name,
      SUM(oi.quantity) as total_quantity_sold,
      SUM(oi.subtotal) as total_revenue
    FROM order_items oi
    JOIN orders o ON oi.booking_id = o.booking_id
    WHERE o.payment_status = 'Paid'
    GROUP BY oi.snack_name
    ORDER BY total_quantity_sold DESC
    LIMIT 5
  `).all();

  // Low stock snacks alert
  const lowStock = db.prepare(`
    SELECT id, name, category, stock, is_available, price
    FROM snacks
    WHERE stock <= 10
    ORDER BY stock ASC
  `).all();

  // Total snacks available
  const menuOverview = db.prepare(`
    SELECT 
      COUNT(*) as total_snacks,
      COALESCE(SUM(CASE WHEN is_available = 1 AND stock > 0 THEN 1 ELSE 0 END), 0) as in_stock_snacks,
      COALESCE(SUM(CASE WHEN stock <= 0 THEN 1 ELSE 0 END), 0) as out_of_stock_snacks
    FROM snacks
  `).get();

  // Total registered students
  const studentStats = db.prepare(`
    SELECT COUNT(*) as total_students FROM students
  `).get();

  return {
    today: todayStats,
    allTime: allTimeStats,
    topSnacks,
    lowStock,
    menuOverview,
    studentStats
  };
}

// Reset Demo Data helper
function resetDemoData() {
  db.exec('DELETE FROM order_items;');
  db.exec('DELETE FROM orders;');
  db.exec('DELETE FROM snacks;');
  seedDefaultData();
  return { success: true, message: 'Demo data reset successfully.' };
}

function checkDatabaseHealth() {
  const row = db.prepare('SELECT 1 as ok').get();
  return row && row.ok === 1;
}

// Initialize on module load
initDatabase();

module.exports = {
  db,
  checkDatabaseHealth,
  registerStudent,
  loginStudent,
  getStudentProfile,
  updateStudentProfile,
  getAllStudents,
  loginAdmin,
  updateAdminProfile,
  getAllSnacks,
  getSnackById,
  addSnack,
  updateSnack,
  updateSnackStock,
  deleteSnack,
  createPreBooking,
  getOrderDetails,
  getStudentOrders,
  getAllOrders,
  verifyCashPayment,
  updateOrderStatus,
  getDailyReports,
  resetDemoData
};
