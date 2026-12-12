/**
 * Smart Canteen Server
 * Full REST API and Static File Server for College Snacks Pre-Booking & Billing System.
 * Built with standard Node.js runtime (zero npm dependencies required).
 */

const http = require('http');
const url = require('url');
const path = require('path');
const fs = require('fs');
const db = require('./database');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const CLIENT_DIR = path.resolve(__dirname, '..', 'client');

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()'
};

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon'
};

// Helper to build the base URL from incoming request headers (supports reverse proxies)
function getBaseUrl(req) {
  const protoHeader = req.headers['x-forwarded-proto'];
  const rawProto = protoHeader ? protoHeader.split(',')[0].trim().toLowerCase() : 'http';
  const proto = rawProto === 'https' ? 'https' : 'http';
  const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`);
  const safeHost = /^[a-zA-Z0-9.-]+(:\d+)?$/.test(rawHost) ? rawHost : `localhost:${PORT}`;
  return `${proto}://${safeHost}`;
}

// Helper to send JSON responses
function sendJSON(res, statusCode, data) {
  res.writeHead(statusCode, {
    ...SECURITY_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
  });
  res.end(JSON.stringify(data));
}

// Helper to parse JSON body (allow up to 10MB for base64 photo uploads)
function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
      if (body.length > 10 * 1024 * 1024) { // 10MB limit for high-res photo uploads
        req.connection.destroy();
        reject(new Error('Request payload too large'));
      }
    });
    req.on('end', () => {
      if (!body) {
        return resolve({});
      }
      try {
        resolve(JSON.parse(body));
      } catch (err) {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

// Helper to serve static files from client directory
function serveStaticFile(req, res, pathname) {
  const rawPath = pathname === '/' ? '/index.html' : pathname;
  let decodedPath = rawPath;
  try {
    decodedPath = decodeURIComponent(rawPath);
  } catch (e) {
    res.writeHead(400, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('400 Bad Request');
    return;
  }

  const relativePath = decodedPath.replace(/^[/\\]+/, '');
  const filePath = path.resolve(CLIENT_DIR, relativePath);

  // Prevent directory traversal outside CLIENT_DIR
  if (filePath !== CLIENT_DIR && !filePath.startsWith(CLIENT_DIR + path.sep)) {
    res.writeHead(403, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('403 Forbidden');
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      // If not found, return 404
      res.writeHead(404, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    res.writeHead(200, {
      ...SECURITY_HEADERS,
      'Content-Type': contentType,
      'Cache-Control': 'no-cache',
      'Access-Control-Allow-Origin': '*'
    });

    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
  });
}

// Request Dispatcher
const server = http.createServer(async (req, res) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '86400'
    });
    res.end();
    return;
  }

  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;
  const method = req.method.toUpperCase();
  const query = parsedUrl.query;

  try {
    // ---------------------------------------------------------
    // HEALTH CHECK & SEO ROUTES
    // ---------------------------------------------------------
    if (method === 'GET' && pathname === '/api/health') {
      const dbOk = db.checkDatabaseHealth();
      return sendJSON(res, 200, {
        success: true,
        status: 'ok',
        database: dbOk ? 'connected' : 'error',
        timestamp: new Date().toISOString()
      });
    }

    if (method === 'GET' && pathname === '/robots.txt') {
      const baseUrl = getBaseUrl(req);
      const robotsTxt = [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin.html',
        'Disallow: /api/',
        `Sitemap: ${baseUrl}/sitemap.xml`,
        ''
      ].join('\n');
      res.writeHead(200, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(robotsTxt);
      return;
    }

    if (method === 'GET' && pathname === '/sitemap.xml') {
      const baseUrl = getBaseUrl(req);
      const today = new Date().toISOString().slice(0, 10);
      const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${baseUrl}/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${baseUrl}/index.html</loc>
    <lastmod>${today}</lastmod>
    <changefreq>daily</changefreq>
    <priority>0.8</priority>
  </url>
</urlset>
`;
      res.writeHead(200, { ...SECURITY_HEADERS, 'Content-Type': 'application/xml; charset=utf-8' });
      res.end(sitemapXml);
      return;
    }

    // ---------------------------------------------------------
    // API ROUTES
    // ---------------------------------------------------------

    // --- STUDENT AUTH ROUTES ---
    if (method === 'POST' && pathname === '/api/student/register') {
      const body = await parseBody(req);
      if (!body.studentId || !body.name || !body.department || !body.password) {
        return sendJSON(res, 400, { success: false, error: 'Student ID, Name, Department, and Password are required.' });
      }
      try {
        const student = db.registerStudent(
          body.studentId.trim().toUpperCase(),
          body.name.trim(),
          body.department.trim(),
          body.password,
          body.dob ? body.dob.trim() : null,
          body.occupation ? body.occupation.trim() : 'Student',
          body.photoUrl ? body.photoUrl.trim() : null
        );
        return sendJSON(res, 201, { success: true, message: 'Registration successful!', student });
      } catch (err) {
        return sendJSON(res, 400, { success: false, error: err.message });
      }
    }

    if (method === 'PUT' && pathname === '/api/student/profile') {
      const body = await parseBody(req);
      if (!body.studentId) {
        return sendJSON(res, 400, { success: false, error: 'studentId is required.' });
      }
      try {
        const updated = db.updateStudentProfile(body.studentId.trim().toUpperCase(), body);
        return sendJSON(res, 200, { success: true, message: 'Profile updated successfully!', student: updated });
      } catch (err) {
        return sendJSON(res, 400, { success: false, error: err.message });
      }
    }

    if (method === 'POST' && pathname === '/api/student/login') {
      const body = await parseBody(req);
      if (!body.studentId || !body.password) {
        return sendJSON(res, 400, { success: false, error: 'Student ID and Password are required.' });
      }
      try {
        const student = db.loginStudent(body.studentId.trim().toUpperCase(), body.password);
        return sendJSON(res, 200, { success: true, message: 'Login successful!', student });
      } catch (err) {
        return sendJSON(res, 401, { success: false, error: err.message });
      }
    }

    if (method === 'GET' && pathname === '/api/student/profile') {
      const studentId = query.studentId ? query.studentId.trim().toUpperCase() : null;
      if (!studentId) {
        return sendJSON(res, 400, { success: false, error: 'studentId query param is required.' });
      }
      const profile = db.getStudentProfile(studentId);
      if (!profile) {
        return sendJSON(res, 404, { success: false, error: 'Student profile not found.' });
      }
      return sendJSON(res, 200, { success: true, profile });
    }

    // --- ADMIN AUTH ROUTES ---
    if (method === 'POST' && pathname === '/api/admin/login') {
      const body = await parseBody(req);
      if (!body.username || !body.password) {
        return sendJSON(res, 400, { success: false, error: 'Username and Password are required.' });
      }
      try {
        const admin = db.loginAdmin(body.username.trim(), body.password);
        return sendJSON(res, 200, { success: true, message: 'Admin authenticated!', admin });
      } catch (err) {
        return sendJSON(res, 401, { success: false, error: err.message });
      }
    }

    if (method === 'PUT' && pathname === '/api/admin/profile') {
      const body = await parseBody(req);
      if (!body.username) {
        return sendJSON(res, 400, { success: false, error: 'username is required.' });
      }
      try {
        const updated = db.updateAdminProfile(body.username.trim(), body);
        return sendJSON(res, 200, { success: true, message: 'Admin profile updated!', admin: updated });
      } catch (err) {
        return sendJSON(res, 400, { success: false, error: err.message });
      }
    }

    // --- SNACKS MENU ROUTES ---
    if (method === 'GET' && pathname === '/api/snacks') {
      const availableOnly = query.availableOnly === 'true';
      const snacks = db.getAllSnacks(!availableOnly);
      return sendJSON(res, 200, { success: true, snacks });
    }

    if (method === 'GET' && pathname.startsWith('/api/snacks/')) {
      const id = parseInt(pathname.split('/')[3], 10);
      const snack = db.getSnackById(id);
      if (!snack) {
        return sendJSON(res, 404, { success: false, error: 'Snack not found.' });
      }
      return sendJSON(res, 200, { success: true, snack });
    }

    if (method === 'POST' && pathname === '/api/admin/snacks') {
      const body = await parseBody(req);
      if (!body.name || body.price === undefined || body.stock === undefined) {
        return sendJSON(res, 400, { success: false, error: 'Name, Price, and Stock are required.' });
      }
      const newSnack = db.addSnack(body);
      return sendJSON(res, 201, { success: true, message: 'Snack added to canteen menu!', snack: newSnack });
    }

    if (method === 'PUT' && pathname.startsWith('/api/admin/snacks/')) {
      const id = parseInt(pathname.split('/')[4], 10);
      const body = await parseBody(req);
      const updated = db.updateSnack(id, body);
      return sendJSON(res, 200, { success: true, message: 'Snack updated successfully!', snack: updated });
    }

    if (method === 'PATCH' && pathname.match(/^\/api\/admin\/snacks\/\d+\/stock$/)) {
      const parts = pathname.split('/');
      const id = parseInt(parts[4], 10);
      const body = await parseBody(req);
      if (body.stock === undefined) {
        return sendJSON(res, 400, { success: false, error: 'stock is required.' });
      }
      const updated = db.updateSnackStock(id, body.stock);
      return sendJSON(res, 200, { success: true, message: 'Stock updated!', snack: updated });
    }

    if (method === 'DELETE' && pathname.startsWith('/api/admin/snacks/')) {
      const id = parseInt(pathname.split('/')[4], 10);
      const result = db.deleteSnack(id);
      return sendJSON(res, 200, result);
    }

    // --- PRE-BOOKING & ORDER ROUTES ---
    if (method === 'POST' && pathname === '/api/orders') {
      const body = await parseBody(req);
      if (!body.studentId || !body.items || !Array.isArray(body.items) || body.items.length === 0) {
        return sendJSON(res, 400, { success: false, error: 'Student ID and cart items are required.' });
      }
      try {
        const order = db.createPreBooking(body.studentId.trim().toUpperCase(), body.items);
        return sendJSON(res, 201, {
          success: true,
          message: 'Snacks pre-booked successfully! Pay cash at the canteen counter.',
          order
        });
      } catch (err) {
        return sendJSON(res, 400, { success: false, error: err.message });
      }
    }

    if (method === 'GET' && pathname === '/api/student/orders') {
      const studentId = query.studentId ? query.studentId.trim().toUpperCase() : null;
      if (!studentId) {
        return sendJSON(res, 400, { success: false, error: 'studentId query param is required.' });
      }
      const orders = db.getStudentOrders(studentId);
      return sendJSON(res, 200, { success: true, orders });
    }

    if (method === 'GET' && pathname.startsWith('/api/orders/')) {
      const bookingId = pathname.split('/')[3];
      const order = db.getOrderDetails(bookingId);
      if (!order) {
        return sendJSON(res, 404, { success: false, error: 'Order with Booking ID ' + bookingId + ' not found.' });
      }
      return sendJSON(res, 200, { success: true, order });
    }

    // --- ADMIN COUNTER VERIFICATION & ORDER MANAGEMENT ---
    if (method === 'GET' && pathname === '/api/admin/orders') {
      const filters = {
        payment_status: query.payment_status || 'all',
        order_status: query.order_status || 'all',
        search: query.search || ''
      };
      const orders = db.getAllOrders(filters);
      return sendJSON(res, 200, { success: true, orders });
    }

    if (method === 'GET' && pathname.startsWith('/api/admin/order-verify/')) {
      const bookingId = pathname.split('/')[4];
      const order = db.getOrderDetails(bookingId);
      if (!order) {
        return sendJSON(res, 404, { success: false, error: 'Booking ID not found.' });
      }
      return sendJSON(res, 200, { success: true, order });
    }

    if (method === 'POST' && pathname.match(/^\/api\/admin\/orders\/[^\/]+\/verify-cash$/)) {
      const parts = pathname.split('/');
      const bookingId = parts[4];
      const body = await parseBody(req);
      const adminUser = body.adminUsername || 'admin';
      try {
        const result = db.verifyCashPayment(bookingId, adminUser);
        return sendJSON(res, 200, { success: true, ...result });
      } catch (err) {
        return sendJSON(res, 400, { success: false, error: err.message });
      }
    }

    if (method === 'PATCH' && pathname.match(/^\/api\/admin\/orders\/[^\/]+\/status$/)) {
      const parts = pathname.split('/');
      const bookingId = parts[4];
      const body = await parseBody(req);
      if (!body.status) {
        return sendJSON(res, 400, { success: false, error: 'status is required.' });
      }
      try {
        const order = db.updateOrderStatus(bookingId, body.status);
        return sendJSON(res, 200, { success: true, message: `Order status updated to ${body.status}`, order });
      } catch (err) {
        return sendJSON(res, 400, { success: false, error: err.message });
      }
    }

    // --- ADMIN REPORTS & STUDENTS ---
    if (method === 'GET' && pathname === '/api/admin/reports/daily') {
      const reports = db.getDailyReports();
      return sendJSON(res, 200, { success: true, reports });
    }

    if (method === 'GET' && pathname === '/api/admin/students') {
      const students = db.getAllStudents();
      return sendJSON(res, 200, { success: true, students });
    }

    if (method === 'POST' && pathname === '/api/admin/reset-demo') {
      const result = db.resetDemoData();
      return sendJSON(res, 200, result);
    }

    // ---------------------------------------------------------
    // STATIC FILE SERVING
    // ---------------------------------------------------------
    serveStaticFile(req, res, pathname);

  } catch (err) {
    console.error('Unhandled Server Error:', err);
    sendJSON(res, 500, { success: false, error: 'Internal Server Error: ' + err.message });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`====================================================`);
  console.log(`🚀 Smart Canteen Server running on http://${HOST}:${PORT}`);
  console.log(`📱 Student Portal: http://localhost:${PORT}/index.html`);
  console.log(`🛡️ Admin Portal:   http://localhost:${PORT}/admin.html`);
  console.log(`====================================================`);
});

module.exports = server;
