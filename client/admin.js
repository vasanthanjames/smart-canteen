/**
 * Smart Canteen - Admin & Cash Counter Portal Script (admin.js)
 */

const API_BASE = '/api';

// State
let currentAdmin = null;
let allSnacks = [];
let allOrders = [];
let currentFilterPayment = 'all';
let currentFilterOrder = 'all';
let orderSearchQuery = '';

// Storage key
const STORAGE_ADMIN_KEY = 'smart_canteen_admin';

// DOM Elements
const adminLoginModal = document.getElementById('adminLoginModal');
const adminLoginForm = document.getElementById('adminLoginForm');
const adminUsernameInput = document.getElementById('adminUsername');
const adminPasswordInput = document.getElementById('adminPassword');
const fillAdminDemoBtn = document.getElementById('fillAdminDemoBtn');
const adminAuthNavContainer = document.getElementById('adminAuthNavContainer');

// KPI Metrics
const kpiTotalOrders = document.getElementById('kpiTotalOrders');
const kpiTotalRevenue = document.getElementById('kpiTotalRevenue');
const kpiPendingCash = document.getElementById('kpiPendingCash');
const kpiCompletedOrders = document.getElementById('kpiCompletedOrders');
const kpiTotalStudents = document.getElementById('kpiTotalStudents');
const tabStudentCountBadge = document.getElementById('tabStudentCountBadge');

// Counter Quick Verify Section
const counterLookupForm = document.getElementById('counterLookupForm');
const counterBookingIdInput = document.getElementById('counterBookingIdInput');
const counterResultCard = document.getElementById('counterResultCard');

// Tabs
const tabButtons = document.querySelectorAll('[data-admin-tab]');
const tabPanes = document.querySelectorAll('.admin-tab-pane');

// Live Orders Elements
const adminOrderSearchInput = document.getElementById('adminOrderSearchInput');
const adminPaymentFilter = document.getElementById('adminPaymentFilter');
const adminStatusFilter = document.getElementById('adminStatusFilter');
const refreshAdminOrdersBtn = document.getElementById('refreshAdminOrdersBtn');
const adminOrdersTableBody = document.getElementById('adminOrdersTableBody');

// Snack Menu Management
const openAddSnackModalBtn = document.getElementById('openAddSnackModalBtn');
const snackModal = document.getElementById('snackModal');
const closeSnackModalBtn = document.getElementById('closeSnackModalBtn');
const snackForm = document.getElementById('snackForm');
const snackModalTitle = document.getElementById('snackModalTitle');
const adminSnacksTableBody = document.getElementById('adminSnacksTableBody');

// Reports Elements
const topSnacksListContainer = document.getElementById('topSnacksListContainer');
const lowStockListContainer = document.getElementById('lowStockListContainer');
const printReportBtn = document.getElementById('printReportBtn');
const resetDemoBtn = document.getElementById('resetDemoBtn');

// Students Table
const adminStudentsTableBody = document.getElementById('adminStudentsTableBody');

// Receipt Modal
const adminReceiptModal = document.getElementById('adminReceiptModal');
const adminReceiptCard = document.getElementById('adminReceiptCard');
const closeAdminReceiptModalBtn = document.getElementById('closeAdminReceiptModalBtn');
const closeAdminReceiptBtn = document.getElementById('closeAdminReceiptBtn');
const printAdminReceiptBtn = document.getElementById('printAdminReceiptBtn');

// Toast
const toastContainer = document.getElementById('toastContainer');

// Init
document.addEventListener('DOMContentLoaded', () => {
  setupEventListeners();
  checkAdminAuth();
});

// Toast notification helper
function showToast(message, type = 'info') {
  if (!toastContainer) return;
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span class="toast-icon">${type === 'success' ? '✅' : type === 'error' ? '❌' : 'ℹ️'}</span>
    <span class="toast-message">${message}</span>
  `;
  toastContainer.appendChild(toast);
  setTimeout(() => {
    toast.style.animation = 'slideOut 0.3s forwards ease';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

// Authentication Check
function checkAdminAuth() {
  try {
    const raw = localStorage.getItem(STORAGE_ADMIN_KEY);
    if (raw) {
      currentAdmin = JSON.parse(raw);
    }
  } catch (e) {
    currentAdmin = null;
  }

  if (currentAdmin) {
    adminLoginModal?.classList.remove('active');
    renderAdminNav();
    loadAllAdminData();
  } else {
    adminLoginModal?.classList.add('active');
    renderAdminNav();
  }
}

function renderAdminNav() {
  if (!adminAuthNavContainer) return;

  if (currentAdmin) {
    const avatar = currentAdmin.photo_url || 'assets/default_snack.svg';
    adminAuthNavContainer.innerHTML = `
      <div style="display: flex; align-items: center; gap: 0.6rem; background: rgba(255,255,255,0.06); padding: 0.35rem 0.8rem; border-radius: 999px; border: 1px solid var(--border-color);">
        <img src="${avatar}" alt="Admin Photo" style="width: 28px; height: 28px; border-radius: 50%; object-fit: cover;" onerror="this.src='assets/default_snack.svg'">
        <div style="text-align: left; line-height: 1.2;">
          <div style="font-weight: 700; font-size: 0.88rem; color: var(--text-main);">${currentAdmin.name}</div>
          <div style="font-size: 0.74rem; color: var(--text-muted);">${currentAdmin.occupation || 'Canteen Manager'}</div>
        </div>
        <button class="btn btn-outline btn-sm" id="adminLogoutBtn" style="padding: 0.2rem 0.5rem; font-size: 0.75rem; margin-left: 0.3rem;">Logout</button>
      </div>
    `;

    document.getElementById('adminLogoutBtn')?.addEventListener('click', logoutAdmin);
    renderAdminProfileTab();
  } else {
    adminAuthNavContainer.innerHTML = `
      <button class="btn btn-primary btn-sm" id="openAdminLoginBtn">
        🛡️ Admin Login
      </button>
    `;
    document.getElementById('openAdminLoginBtn')?.addEventListener('click', () => {
      adminLoginModal?.classList.add('active');
    });
  }
}

function logoutAdmin() {
  currentAdmin = null;
  localStorage.removeItem(STORAGE_ADMIN_KEY);
  renderAdminNav();
  adminLoginModal?.classList.add('active');
  showToast('Logged out of Admin portal.', 'info');
}

// Load All Data
async function loadAllAdminData() {
  await Promise.all([
    fetchKPIsAndReports(),
    fetchAdminOrders(),
    fetchAdminSnacks(),
    fetchAdminStudents()
  ]);
}

// 1. KPI & Analytics
async function fetchKPIsAndReports() {
  try {
    const res = await fetch(`${API_BASE}/admin/reports/daily`);
    const data = await res.json();
    if (data.success && data.reports) {
      const { today, allTime, topSnacks, lowStock, studentStats } = data.reports;

      if (kpiTotalOrders) kpiTotalOrders.textContent = today.total_orders ?? allTime.total_orders ?? 0;
      if (kpiTotalRevenue) kpiTotalRevenue.textContent = `₹${today.total_paid_revenue ?? 0}`;
      if (kpiPendingCash) kpiPendingCash.textContent = `₹${today.total_pending_cash ?? 0}`;
      if (kpiCompletedOrders) kpiCompletedOrders.textContent = today.completed_orders_count ?? 0;
      if (kpiTotalStudents) kpiTotalStudents.textContent = studentStats?.total_students ?? 0;
      if (tabStudentCountBadge) tabStudentCountBadge.textContent = studentStats?.total_students ?? 0;

      // Top snacks
      if (topSnacksListContainer) {
        if (!topSnacks || topSnacks.length === 0) {
          topSnacksListContainer.innerHTML = `<div style="color: var(--text-muted); padding: 1rem 0;">No snacks sold yet.</div>`;
        } else {
          topSnacksListContainer.innerHTML = topSnacks.map((s, idx) => `
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 0.5rem 0; border-bottom: 1px dashed var(--border-color);">
              <div>
                <strong>#${idx + 1} ${s.name}</strong>
                <div style="font-size: 0.75rem; color: var(--text-muted);">${s.total_sold} units pre-booked</div>
              </div>
              <span class="badge badge-success">₹${s.total_revenue}</span>
            </div>
          `).join('');
        }
      }

      // Low stock alerts
      if (lowStockListContainer) {
        if (!lowStock || lowStock.length === 0) {
          lowStockListContainer.innerHTML = `<div style="color: var(--text-muted); padding: 1rem 0;">All snacks have plenty of stock!</div>`;
        } else {
          lowStockListContainer.innerHTML = lowStock.map(s => `
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 0.5rem 0; border-bottom: 1px dashed var(--border-color);">
              <div>
                <strong>${s.name}</strong>
                <div style="font-size: 0.75rem; color: var(--text-muted);">₹${s.price} each</div>
              </div>
              <span class="badge badge-warning">${s.stock} Left</span>
            </div>
          `).join('');
        }
      }
    }
  } catch (err) {
    console.error(err);
  }
}

// 2. Orders Table
async function fetchAdminOrders() {
  try {
    const res = await fetch(`${API_BASE}/admin/orders?payment_status=${currentFilterPayment}&order_status=${currentFilterOrder}`);
    const data = await res.json();
    if (data.success) {
      allOrders = data.orders;
      renderAdminOrdersTable();
    }
  } catch (err) {
    console.error(err);
  }
}

function renderAdminOrdersTable() {
  if (!adminOrdersTableBody) return;

  const filtered = allOrders.filter(order => {
    if (!orderSearchQuery) return true;
    const q = orderSearchQuery.toLowerCase();
    return order.booking_id.toLowerCase().includes(q) ||
           order.student_id.toLowerCase().includes(q) ||
           (order.student_name && order.student_name.toLowerCase().includes(q));
  });

  if (filtered.length === 0) {
    adminOrdersTableBody.innerHTML = `<tr><td colspan="7" style="text-align: center; padding: 2.5rem; color: var(--text-muted);">No pre-booking records match the filters.</td></tr>`;
    return;
  }

  adminOrdersTableBody.innerHTML = filtered.map(order => {
    const isPaid = order.payment_status === 'Paid';
    return `
      <tr>
        <td>
          <span class="booking-id-pill" style="font-size: 0.85rem;">${order.booking_id}</span>
          <div style="font-size: 0.72rem; color: var(--text-muted); margin-top: 2px;">
            ${new Date(order.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </div>
          ${order.expires_at ? `
            <div style="font-size: 0.7rem; color: #f87171; font-weight: 600; margin-top: 2px;">
              Exp: ${new Date(order.expires_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </div>
          ` : ''}
        </td>
        <td>
          <strong>${order.student_name}</strong>
          <div style="font-size: 0.75rem; color: var(--text-muted);">${order.student_id} &bull; ${order.student_dept}</div>
        </td>
        <td>
          <div style="font-size: 0.82rem; line-height: 1.4;">
            ${order.items.map(i => `<div>${i.snack_name} &times; ${i.quantity}</div>`).join('')}
          </div>
        </td>
        <td><strong>₹${order.total_amount}</strong></td>
        <td>
          <span class="badge ${isPaid ? 'badge-success' : 'badge-warning'}">
            ${isPaid ? '✅ Paid' : '⏳ Pending'}
          </span>
          ${isPaid && order.cash_received_by ? `<div style="font-size: 0.7rem; color: var(--text-muted); margin-top: 2px;">by ${order.cash_received_by}</div>` : ''}
        </td>
        <td>
          <select class="form-select" onchange="changeOrderStatus('${order.booking_id}', this.value)" style="padding: 0.25rem 0.5rem; font-size: 0.8rem; width: auto;">
            <option value="Pending Payment" ${order.order_status === 'Pending Payment' ? 'selected' : ''}>Pending Payment</option>
            <option value="Preparing" ${order.order_status === 'Preparing' ? 'selected' : ''}>Preparing</option>
            <option value="Ready for Pickup" ${order.order_status === 'Ready for Pickup' ? 'selected' : ''}>Ready for Pickup</option>
            <option value="Completed" ${order.order_status === 'Completed' ? 'selected' : ''}>Completed</option>
          </select>
        </td>
        <td>
          <div style="display: flex; gap: 0.35rem; align-items: center;">
            ${!isPaid ? `
              <button class="btn btn-primary btn-sm" onclick="verifyOrderCash('${order.booking_id}')" title="Verify Cash & Mark as Paid">
                💵 Mark Paid
              </button>
            ` : `
              <button class="btn btn-secondary btn-sm" onclick="viewAdminBill('${order.booking_id}')">
                🧾 Bill
              </button>
            `}
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

window.verifyOrderCash = async function(bookingId) {
  if (!confirm(`Confirm that you have received CASH at the counter for Booking ID: ${bookingId}?`)) return;

  try {
    const res = await fetch(`${API_BASE}/admin/orders/${bookingId}/verify-cash`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ adminUsername: currentAdmin?.username || 'admin' })
    });
    const data = await res.json();
    if (data.success) {
      showToast(`Payment of ₹${data.order.total_amount} verified! Bill generated.`, 'success');
      fetchAdminOrders();
      fetchKPIsAndReports();
      // If currently looked up in counter box, update it
      if (counterResultCard.style.display !== 'none') {
        lookupBooking(bookingId);
      }
      viewAdminBill(bookingId);
    } else {
      showToast(data.error || 'Payment verification failed.', 'error');
    }
  } catch (err) {
    showToast('Server connection failed.', 'error');
  }
};

window.changeOrderStatus = async function(bookingId, status) {
  try {
    const res = await fetch(`${API_BASE}/admin/orders/${bookingId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    });
    const data = await res.json();
    if (data.success) {
      showToast(`Order status updated to: ${status}`, 'success');
      fetchAdminOrders();
      fetchKPIsAndReports();
      if (counterResultCard.style.display !== 'none') {
        lookupBooking(bookingId);
      }
    } else {
      showToast(data.error || 'Failed to update order status.', 'error');
    }
  } catch (err) {
    showToast('Server error.', 'error');
  }
};

// 3. Counter Quick Lookup
async function lookupBooking(bookingId) {
  if (!bookingId) return;

  try {
    counterResultCard.style.display = 'block';
    counterResultCard.innerHTML = `<div style="text-align: center; color: var(--text-muted); padding: 1.5rem;">Checking booking records...</div>`;

    const res = await fetch(`${API_BASE}/admin/order-verify/${encodeURIComponent(bookingId)}`);
    const data = await res.json();

    if (!data.success || !data.order) {
      counterResultCard.innerHTML = `
        <div style="text-align: center; color: #ef4444; padding: 1rem;">
          <div style="font-size: 2rem;">❌</div>
          <strong>Booking Not Found</strong>
          <p style="margin: 0.25rem 0 0 0; font-size: 0.85rem;">No active order found with ID "${bookingId}".</p>
        </div>
      `;
      return;
    }

    const order = data.order;
    const isPaid = order.payment_status === 'Paid';

    counterResultCard.innerHTML = `
      <div style="border-left: 4px solid ${isPaid ? '#22c55e' : '#ef4444'}; padding-left: 1rem;">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 0.5rem; margin-bottom: 0.8rem;">
          <div>
            <span class="booking-id-pill" style="font-size: 1.1rem;">${order.booking_id}</span>
            <div style="font-size: 0.88rem; color: var(--text-main); margin-top: 0.25rem;">
              Student: <strong>${order.student_name}</strong> (${order.student_id}) &bull; ${order.student_dept}
            </div>
          </div>
          <div>
            <span class="badge ${isPaid ? 'badge-success' : 'badge-danger'}" style="font-size: 0.95rem; padding: 0.4rem 0.8rem;">
              ${isPaid ? '✅ PAID CASH' : '❌ PAYMENT PENDING'}
            </span>
          </div>
        </div>

        <div style="background: rgba(255,255,255,0.03); padding: 0.75rem 1rem; border-radius: var(--radius-sm); margin-bottom: 1rem;">
          <strong style="color: var(--primary); font-size: 0.9rem;">Ordered Snacks:</strong>
          <div style="margin-top: 0.4rem;">
            ${order.items.map(i => `
              <div style="display: flex; justify-content: space-between; padding: 0.2rem 0; font-size: 0.85rem; border-bottom: 1px dashed rgba(255,255,255,0.06);">
                <span>${i.snack_name} &times; ${i.quantity}</span>
                <span>₹${i.subtotal}</span>
              </div>
            `).join('')}
          </div>
          <div style="display: flex; justify-content: space-between; margin-top: 0.5rem; font-weight: bold; font-size: 1.05rem;">
            <span>Grand Total:</span>
            <span style="color: var(--primary);">₹${order.total_amount}</span>
          </div>
        </div>

        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.75rem;">
          <div>
            ${!isPaid ? `
              <button class="btn btn-primary" onclick="verifyOrderCash('${order.booking_id}')">
                💵 Collect ₹${order.total_amount} Cash &amp; Mark Paid
              </button>
            ` : `
              <div style="display: flex; align-items: center; gap: 0.5rem;">
                <span style="font-size: 0.85rem;">Order Stage:</span>
                <select class="form-select" onchange="changeOrderStatus('${order.booking_id}', this.value)" style="width: auto; padding: 0.3rem 0.6rem;">
                  <option value="Preparing" ${order.order_status === 'Preparing' ? 'selected' : ''}>Preparing</option>
                  <option value="Ready for Pickup" ${order.order_status === 'Ready for Pickup' ? 'selected' : ''}>Ready for Pickup</option>
                  <option value="Completed" ${order.order_status === 'Completed' ? 'selected' : ''}>Completed</option>
                </select>
                ${order.order_status !== 'Completed' ? `
                  <button class="btn btn-primary btn-sm" onclick="changeOrderStatus('${order.booking_id}', 'Completed')">
                    ✅ Hand Over &amp; Complete
                  </button>
                ` : '<span class="badge badge-success">Order Dispensed</span>'}
              </div>
            `}
          </div>

          <button class="btn btn-secondary btn-sm" onclick="viewAdminBill('${order.booking_id}')">
            🧾 View / Print Digital Receipt
          </button>
        </div>
      </div>
    `;
  } catch (err) {
    counterResultCard.innerHTML = `<div style="color: #ef4444; padding: 1rem;">Failed to lookup booking ID.</div>`;
  }
}

// 4. Digital Bill Generation Modal
window.viewAdminBill = async function(bookingId) {
  try {
    const res = await fetch(`${API_BASE}/orders/${bookingId}`);
    const data = await res.json();
    if (!data.success) {
      showToast('Could not find order.', 'error');
      return;
    }

    const order = data.order;
    const isPaid = order.payment_status === 'Paid';

    adminReceiptCard.innerHTML = `
      <div style="text-align: center; border-bottom: 2px dashed var(--border-color); padding-bottom: 0.75rem; margin-bottom: 1rem;">
        <div style="font-size: 1.1rem; font-weight: 800; color: var(--primary);">SMART COLLEGE CANTEEN</div>
        <div style="font-size: 0.85rem; color: var(--text-muted);">Campus Snacks Pre-Booking &amp; Counter Billing System</div>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem; font-size: 0.85rem; margin-bottom: 1rem;">
        <div><strong>Booking ID:</strong> <span class="booking-id-pill" style="font-size: 0.8rem;">${order.booking_id}</span></div>
        <div style="text-align: right;"><strong>Date:</strong> ${new Date(order.created_at).toLocaleString()}</div>
        <div><strong>Student Name:</strong> ${order.student_name}</div>
        <div style="text-align: right;"><strong>Student ID:</strong> ${order.student_id} (${order.student_dept})</div>
      </div>

      <table style="width: 100%; font-size: 0.85rem; border-collapse: collapse; margin-bottom: 1rem;">
        <thead>
          <tr style="border-bottom: 1px solid var(--border-color); text-align: left;">
            <th style="padding: 0.35rem 0;">Item</th>
            <th style="text-align: center; padding: 0.35rem 0;">Qty</th>
            <th style="text-align: right; padding: 0.35rem 0;">Price</th>
            <th style="text-align: right; padding: 0.35rem 0;">Subtotal</th>
          </tr>
        </thead>
        <tbody>
          ${order.items.map(item => `
            <tr style="border-bottom: 1px dashed rgba(255,255,255,0.06);">
              <td style="padding: 0.35rem 0;">${item.snack_name}</td>
              <td style="text-align: center; padding: 0.35rem 0;">${item.quantity}</td>
              <td style="text-align: right; padding: 0.35rem 0;">₹${item.unit_price}</td>
              <td style="text-align: right; padding: 0.35rem 0;">₹${item.subtotal}</td>
            </tr>
          `).join('')}
        </tbody>
        <tfoot>
          <tr>
            <td colspan="3" style="text-align: right; font-weight: bold; padding: 0.6rem 0; font-size: 1rem;">Total Amount Paid:</td>
            <td style="text-align: right; font-weight: bold; padding: 0.6rem 0; font-size: 1rem; color: var(--primary);">₹${order.total_amount}</td>
          </tr>
        </tfoot>
      </table>

      <div style="border: 2px dashed ${isPaid ? '#22c55e' : '#ef4444'}; padding: 0.75rem; border-radius: 8px; text-align: center; margin-bottom: 0.75rem;">
        <div style="font-weight: 800; font-size: 1.1rem; color: ${isPaid ? '#22c55e' : '#ef4444'};">
          ${isPaid ? 'PAID IN CASH' : 'PAYMENT PENDING'}
        </div>
        <div style="font-size: 0.75rem; color: var(--text-muted); margin-top: 2px;">
          ${isPaid ? `Payment received at canteen counter by ${order.cash_received_by || 'Admin'}.` : 'Student must pay cash at counter.'}
        </div>
      </div>
    `;

    adminReceiptModal?.classList.add('active');
  } catch (err) {
    showToast('Failed to load bill receipt.', 'error');
  }
};

// 5. Snacks Management
async function fetchAdminSnacks() {
  try {
    const res = await fetch(`${API_BASE}/snacks`);
    const data = await res.json();
    if (data.success) {
      allSnacks = data.snacks;
      renderAdminSnacksTable();
    }
  } catch (err) {
    console.error(err);
  }
}

function renderAdminSnacksTable() {
  if (!adminSnacksTableBody) return;

  if (allSnacks.length === 0) {
    adminSnacksTableBody.innerHTML = `<tr><td colspan="6" style="text-align: center; padding: 2rem;">No snacks on menu.</td></tr>`;
    return;
  }

  adminSnacksTableBody.innerHTML = allSnacks.map(snack => {
    const isOut = snack.stock <= 0 || snack.is_available === 0;
    return `
      <tr>
        <td>
          <div style="display: flex; align-items: center; gap: 0.75rem;">
            <img src="${snack.image_url || 'assets/default_snack.svg'}" alt="${snack.name}" style="width: 36px; height: 36px; object-fit: contain; border-radius: 6px; background: rgba(255,255,255,0.05); padding: 3px;" onerror="this.src='assets/default_snack.svg'">
            <div>
              <strong>${snack.name}</strong>
              <div style="font-size: 0.75rem; color: var(--text-muted);">${snack.description || ''}</div>
            </div>
          </div>
        </td>
        <td><span class="badge badge-secondary">${snack.category}</span></td>
        <td><strong>₹${snack.price}</strong></td>
        <td>
          <div style="display: flex; align-items: center; gap: 0.4rem;">
            <input type="number" min="0" value="${snack.stock}" id="stock_input_${snack.id}" style="width: 65px; padding: 0.25rem 0.4rem; background: var(--bg-card); color: var(--text-main); border: 1px solid var(--border-color); border-radius: 4px;">
            <button class="btn btn-outline btn-sm" onclick="saveStock(${snack.id})">Save</button>
          </div>
        </td>
        <td>
          <span class="badge ${isOut ? 'badge-warning' : 'badge-success'}">
            ${isOut ? 'Unavailable' : 'Available'}
          </span>
        </td>
        <td>
          <div style="display: flex; gap: 0.35rem;">
            <button class="btn btn-secondary btn-sm" onclick="openEditSnackModal(${snack.id})">✏️ Edit</button>
            <button class="btn btn-outline btn-sm" style="color: #ef4444;" onclick="deleteSnackItem(${snack.id})">🗑️</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

window.saveStock = async function(snackId) {
  const input = document.getElementById(`stock_input_${snackId}`);
  if (!input) return;
  const stock = parseInt(input.value, 10);
  if (isNaN(stock) || stock < 0) {
    showToast('Invalid stock number.', 'error');
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/admin/snacks/${snackId}/stock`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stock })
    });
    const data = await res.json();
    if (data.success) {
      showToast('Stock quantity updated!', 'success');
      fetchAdminSnacks();
      fetchKPIsAndReports();
    } else {
      showToast(data.error || 'Failed to update stock.', 'error');
    }
  } catch (err) {
    showToast('Server error.', 'error');
  }
};

window.openEditSnackModal = function(snackId) {
  const snack = allSnacks.find(s => s.id === snackId);
  if (!snack) return;

  snackModalTitle.textContent = 'Edit Snack Details';
  document.getElementById('snackFormId').value = snack.id;
  document.getElementById('snackFormName').value = snack.name;
  document.getElementById('snackFormCategory').value = snack.category;
  document.getElementById('snackFormPrice').value = snack.price;
  document.getElementById('snackFormStock').value = snack.stock;
  document.getElementById('snackFormAvailable').value = snack.is_available;
  document.getElementById('snackFormDesc').value = snack.description || '';
  document.getElementById('snackFormImage').value = snack.image_url || 'assets/default_snack.svg';

  snackModal?.classList.add('active');
};

window.deleteSnackItem = async function(snackId) {
  if (!confirm('Are you sure you want to remove this snack from the canteen menu?')) return;

  try {
    const res = await fetch(`${API_BASE}/admin/snacks/${snackId}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.success) {
      showToast('Snack removed.', 'info');
      fetchAdminSnacks();
      fetchKPIsAndReports();
    } else {
      showToast(data.error || 'Failed to delete snack.', 'error');
    }
  } catch (err) {
    showToast('Server error.', 'error');
  }
};

// 6. Registered Students
async function fetchAdminStudents() {
  if (!adminStudentsTableBody) return;

  try {
    const res = await fetch(`${API_BASE}/admin/students`);
    const data = await res.json();
    if (data.success) {
      if (kpiTotalStudents) kpiTotalStudents.textContent = data.students.length;
      if (tabStudentCountBadge) tabStudentCountBadge.textContent = data.students.length;

      if (data.students.length === 0) {
        adminStudentsTableBody.innerHTML = `<tr><td colspan="8" style="text-align: center; padding: 2rem;">No students registered yet.</td></tr>`;
        return;
      }
      adminStudentsTableBody.innerHTML = data.students.map(s => `
        <tr>
          <td>
            <img src="${s.photo_url || 'assets/default_snack.svg'}" alt="${s.name}" style="width: 38px; height: 38px; border-radius: 50%; object-fit: cover; background: #1e293b;" onerror="this.src='assets/default_snack.svg'">
          </td>
          <td><strong>${s.student_id}</strong></td>
          <td>${s.name}</td>
          <td><span style="font-size: 0.85rem; color: var(--text-muted);">${s.dob || '--'}</span></td>
          <td><span class="badge badge-secondary">${s.occupation || 'Student'}</span></td>
          <td>${s.department}</td>
          <td>${s.total_orders}</td>
          <td><strong>₹${s.total_spent || 0}</strong></td>
        </tr>
      `).join('');
    }
  } catch (err) {
    console.error(err);
  }
}

// 7. Admin Profile Tab Rendering
function renderAdminProfileTab() {
  if (!currentAdmin) return;
  const photoEl = document.getElementById('adminProfileDisplayPhoto');
  const nameEl = document.getElementById('adminProfileDisplayName');
  const occEl = document.getElementById('adminProfileDisplayOccupation');
  const userEl = document.getElementById('adminProfileDisplayUsername');
  const dobEl = document.getElementById('adminProfileDisplayDob');

  if (photoEl) photoEl.src = currentAdmin.photo_url || 'assets/default_snack.svg';
  if (nameEl) nameEl.textContent = currentAdmin.name;
  if (occEl) occEl.textContent = currentAdmin.occupation || 'Canteen Manager';
  if (userEl) userEl.textContent = currentAdmin.username;
  if (dobEl) dobEl.textContent = currentAdmin.dob ? new Date(currentAdmin.dob).toLocaleDateString([], { year: 'numeric', month: 'long', day: 'numeric' }) : '1990-08-20';

  const formName = document.getElementById('adminProfName');
  const formDob = document.getElementById('adminProfDob');
  const formOcc = document.getElementById('adminProfOccupation');
  const formPhoto = document.getElementById('adminProfPhotoUrl');
  const formPhotoPreview = document.getElementById('adminProfPhotoPreview');

  if (formName) formName.value = currentAdmin.name || '';
  if (formDob) formDob.value = currentAdmin.dob || '1990-08-20';
  if (formOcc) formOcc.value = currentAdmin.occupation || 'Canteen Manager';
  if (formPhoto) formPhoto.value = currentAdmin.photo_url || '';
  if (formPhotoPreview) formPhotoPreview.src = currentAdmin.photo_url || 'assets/default_snack.svg';
}

// Setup Event Listeners
function setupEventListeners() {
  // Helper: compress/resize uploaded admin image to under ~300x300
  function resizeImageFile(file, maxWidth = 300, maxHeight = 300, quality = 0.8) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          let width = img.width;
          let height = img.height;
          if (width > height) {
            if (width > maxWidth) {
              height = Math.round((height * maxWidth) / width);
              width = maxWidth;
            }
          } else {
            if (height > maxHeight) {
              width = Math.round((width * maxHeight) / height);
              height = maxHeight;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  // Admin photo file picker listener
  const adminProfPhotoFile = document.getElementById('adminProfPhotoFile');
  const adminProfPhotoPreview = document.getElementById('adminProfPhotoPreview');
  const adminProfPhotoUrl = document.getElementById('adminProfPhotoUrl');

  adminProfPhotoFile?.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (file) {
      const compressedDataUrl = await resizeImageFile(file);
      if (adminProfPhotoPreview) adminProfPhotoPreview.src = compressedDataUrl;
      if (adminProfPhotoUrl) adminProfPhotoUrl.value = compressedDataUrl;
    }
  });

  adminProfPhotoUrl?.addEventListener('input', (e) => {
    if (adminProfPhotoPreview && e.target.value.trim()) {
      adminProfPhotoPreview.src = e.target.value.trim();
    }
  });

  // Tabs switching
  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const tabTarget = btn.dataset.adminTab;
      tabButtons.forEach(b => b.classList.remove('active'));
      tabPanes.forEach(p => p.style.display = 'none');

      btn.classList.add('active');
      const pane = document.getElementById(tabTarget);
      if (pane) pane.style.display = 'block';

      if (tabTarget === 'ordersTab') fetchAdminOrders();
      if (tabTarget === 'snacksTab') fetchAdminSnacks();
      if (tabTarget === 'reportsTab') fetchKPIsAndReports();
      if (tabTarget === 'studentsTab') fetchAdminStudents();
      if (tabTarget === 'adminProfileTab') renderAdminProfileTab();
    });
  });

  // Admin Profile Form Handler
  const adminProfileForm = document.getElementById('adminProfileForm');
  adminProfileForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentAdmin) return;

    const payload = {
      username: currentAdmin.username,
      name: document.getElementById('adminProfName').value.trim(),
      dob: document.getElementById('adminProfDob').value,
      occupation: document.getElementById('adminProfOccupation').value.trim(),
      photo_url: document.getElementById('adminProfPhotoUrl').value.trim() || null
    };

    try {
      const res = await fetch(`${API_BASE}/admin/profile`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        currentAdmin = data.admin;
        localStorage.setItem(STORAGE_ADMIN_KEY, JSON.stringify(data.admin));
        renderAdminNav();
        renderAdminProfileTab();
        showToast('Admin Profile updated successfully!', 'success');
      } else {
        showToast(data.error || 'Failed to update admin profile.', 'error');
      }
    } catch (err) {
      showToast('Server error.', 'error');
    }
  });

  // Admin Login
  adminLoginForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = adminUsernameInput.value.trim();
    const password = adminPasswordInput.value;

    try {
      const res = await fetch(`${API_BASE}/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await res.json();
      if (data.success) {
        currentAdmin = data.admin;
        localStorage.setItem(STORAGE_ADMIN_KEY, JSON.stringify(data.admin));
        adminLoginModal?.classList.remove('active');
        renderAdminNav();
        loadAllAdminData();
        showToast(`Welcome, ${data.admin.name}!`, 'success');
      } else {
        showToast(data.error || 'Authentication failed.', 'error');
      }
    } catch (err) {
      showToast('Cannot connect to server.', 'error');
    }
  });

  fillAdminDemoBtn?.addEventListener('click', () => {
    adminUsernameInput.value = 'admin';
    adminPasswordInput.value = 'admin123';
  });

  // Counter Lookup Form
  counterLookupForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    lookupBooking(counterBookingIdInput.value.trim());
  });

  // Live Orders Filters
  adminOrderSearchInput?.addEventListener('input', (e) => {
    orderSearchQuery = e.target.value.trim();
    renderAdminOrdersTable();
  });

  adminPaymentFilter?.addEventListener('change', (e) => {
    currentFilterPayment = e.target.value;
    fetchAdminOrders();
  });

  adminStatusFilter?.addEventListener('change', (e) => {
    currentFilterOrder = e.target.value;
    fetchAdminOrders();
  });

  refreshAdminOrdersBtn?.addEventListener('click', () => {
    fetchAdminOrders();
    fetchKPIsAndReports();
    showToast('Orders queue refreshed.', 'info');
  });

  // Snack Add / Edit
  openAddSnackModalBtn?.addEventListener('click', () => {
    snackModalTitle.textContent = 'Add New Snack Item';
    snackForm?.reset();
    const idEl = document.getElementById('snackFormId');
    if (idEl) idEl.value = '';
    const stockEl = document.getElementById('snackFormStock');
    if (stockEl) stockEl.value = 50;
    snackModal?.classList.add('active');
  });

  closeSnackModalBtn?.addEventListener('click', () => snackModal?.classList.remove('active'));

  snackForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('snackFormId')?.value || '';
    const payload = {
      name: document.getElementById('snackFormName')?.value.trim() || '',
      category: document.getElementById('snackFormCategory')?.value || 'Hot Snacks',
      price: parseFloat(document.getElementById('snackFormPrice')?.value) || 0,
      stock: parseInt(document.getElementById('snackFormStock')?.value, 10) || 0,
      is_available: parseInt(document.getElementById('snackFormAvailable')?.value, 10) || 1,
      description: document.getElementById('snackFormDesc')?.value.trim() || '',
      image_url: document.getElementById('snackFormImage')?.value.trim() || 'assets/default_snack.svg'
    };

    try {
      const isEdit = !!id;
      const url = isEdit ? `${API_BASE}/admin/snacks/${id}` : `${API_BASE}/admin/snacks`;
      const method = isEdit ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        showToast(isEdit ? 'Snack updated!' : 'Snack added to menu!', 'success');
        snackModal?.classList.remove('active');
        fetchAdminSnacks();
        fetchKPIsAndReports();
      } else {
        showToast(data.error || 'Failed to save snack.', 'error');
      }
    } catch (err) {
      showToast('Server error.', 'error');
    }
  });

  // Reset Demo Data
  resetDemoBtn?.addEventListener('click', async () => {
    if (!confirm('Are you sure you want to reset demo data? This resets the menu items and bookings.')) return;
    try {
      const res = await fetch(`${API_BASE}/admin/reset-demo`, { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        showToast('Demo data reset successfully!', 'success');
        loadAllAdminData();
      }
    } catch (err) {
      showToast('Failed to reset demo data.', 'error');
    }
  });

  // Print Report
  printReportBtn?.addEventListener('click', () => window.print());

  // Close Admin Receipt
  closeAdminReceiptModalBtn?.addEventListener('click', () => adminReceiptModal?.classList.remove('active'));
  closeAdminReceiptBtn?.addEventListener('click', () => adminReceiptModal?.classList.remove('active'));
  printAdminReceiptBtn?.addEventListener('click', () => window.print());
}
