/**
 * Smart Canteen - Student Portal Frontend Script (app.js)
 */

const API_BASE = '/api';

// State
let currentStudent = null;
let snacksList = [];
let cart = {}; // { snackId: { snack, quantity } }
let activeCategory = 'all';
let searchQuery = '';

// Storage keys
const STORAGE_STUDENT_KEY = 'smart_canteen_student';
const STORAGE_CART_KEY = 'smart_canteen_cart';

const DEPARTMENTS = [
  'Commerce',
  'Economics',
  'English',
  'History',
  'Management Studies',
  'Social Work',
  'Tamil',
  'Actuarial Science',
  'Bioinformatics',
  'Biotechnology',
  'Botany',
  'Chemistry',
  'Computer Application',
  'Computer Science',
  'Data Science',
  'Environmental Sciences',
  'Information Technology',
  'Library and Information Science',
  'Mathematics',
  'Nutrition and Dietetics',
  'Physics',
  'Visual Communication',
  'Zoology'
];

function populateDepartmentSelects() {
  for (const id of ['regDepartment', 'editProfDept']) {
    const select = document.getElementById(id);
    if (!select) continue;
    select.innerHTML = '<option value="">Select Department</option>';
    for (const dept of DEPARTMENTS) {
      const opt = document.createElement('option');
      opt.value = dept;
      opt.textContent = dept;
      select.appendChild(opt);
    }
  }
}

// DOM Elements matching index.html
const snacksGrid = document.getElementById('snacksGrid');
const snackSearchInput = document.getElementById('snackSearchInput');
const categoryPills = document.querySelectorAll('.category-pill');
const authNavContainer = document.getElementById('authNavContainer');
const cartBadge = document.getElementById('cartBadge');
const openCartBtn = document.getElementById('openCartBtn');
const closeCartBtn = document.getElementById('closeCartBtn');
const cartOverlay = document.getElementById('cartOverlay');
const cartItemsList = document.getElementById('cartItemsList');
const cartSubtotalEl = document.getElementById('cartSubtotal');
const cartTotalEl = document.getElementById('cartTotal');
const checkoutBtn = document.getElementById('checkoutBtn');
const bookingsListContainer = document.getElementById('bookingsListContainer');
const refreshBookingsBtn = document.getElementById('refreshBookingsBtn');

// Modals
const authModal = document.getElementById('authModal');
const closeAuthModalBtn = document.getElementById('closeAuthModalBtn');
const tabLoginBtn = document.getElementById('tabLoginBtn');
const tabRegisterBtn = document.getElementById('tabRegisterBtn');
const studentLoginForm = document.getElementById('studentLoginForm');
const studentRegisterForm = document.getElementById('studentRegisterForm');
const fillDemoStudentBtn = document.getElementById('fillDemoStudentBtn');

const orderConfirmModal = document.getElementById('orderConfirmModal');
const closeConfirmModalBtn = document.getElementById('closeConfirmModalBtn');
const closeConfirmBtn = document.getElementById('closeConfirmBtn');
const confirmedBookingId = document.getElementById('confirmedBookingId');
const confirmedAmount = document.getElementById('confirmedAmount');
const viewConfirmedBillBtn = document.getElementById('viewConfirmedBillBtn');

const receiptModal = document.getElementById('receiptModal');
const closeReceiptModalBtn = document.getElementById('closeReceiptModalBtn');
const closeReceiptBtn = document.getElementById('closeReceiptBtn');
const printReceiptBtn = document.getElementById('printReceiptBtn');
const toastContainer = document.getElementById('toastContainer');

let latestBookingId = null;

// Init
document.addEventListener('DOMContentLoaded', () => {
  populateDepartmentSelects();
  loadStudentSession();
  loadCartSession();
  setupEventListeners();
  fetchSnacks();
  renderBookingsSection();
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

// Student session persistence
function loadStudentSession() {
  try {
    const raw = localStorage.getItem(STORAGE_STUDENT_KEY);
    if (raw) {
      currentStudent = JSON.parse(raw);
    }
  } catch (e) {
    currentStudent = null;
  }
  renderAuthNav();
}

function saveStudentSession(student) {
  currentStudent = student;
  if (student) {
    localStorage.setItem(STORAGE_STUDENT_KEY, JSON.stringify(student));
  } else {
    localStorage.removeItem(STORAGE_STUDENT_KEY);
  }
  renderAuthNav();
  renderBookingsSection();
}

// Cart persistence
function loadCartSession() {
  try {
    const raw = localStorage.getItem(STORAGE_CART_KEY);
    if (raw) {
      cart = JSON.parse(raw);
    }
  } catch (e) {
    cart = {};
  }
  updateCartUI();
}

function saveCartSession() {
  localStorage.setItem(STORAGE_CART_KEY, JSON.stringify(cart));
  updateCartUI();
}

// Render navigation Auth state & profile card
function renderAuthNav() {
  const profileSection = document.getElementById('studentProfileCardSection');
  if (!authNavContainer) return;

  if (currentStudent) {
    const avatar = currentStudent.photo_url || 'assets/default_snack.svg';
    authNavContainer.innerHTML = `
      <div style="display: flex; align-items: center; gap: 0.6rem; background: rgba(255,255,255,0.06); padding: 0.35rem 0.8rem; border-radius: 999px; border: 1px solid var(--border-color);">
        <img src="${avatar}" alt="Avatar" style="width: 28px; height: 28px; border-radius: 50%; object-fit: cover;" onerror="this.src='assets/default_snack.svg'">
        <div style="text-align: left; line-height: 1.2;">
          <div style="font-weight: 700; font-size: 0.88rem; color: var(--text-main);">${currentStudent.name}</div>
          <div style="font-size: 0.74rem; color: var(--text-muted);">${currentStudent.student_id} &bull; ${currentStudent.occupation || 'Student'}</div>
        </div>
        <button class="btn btn-outline btn-sm" id="logoutBtn" style="padding: 0.2rem 0.5rem; font-size: 0.75rem; margin-left: 0.3rem;">Logout</button>
      </div>
    `;

    document.getElementById('logoutBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      logoutStudent();
    });

    // Populate Student Profile Section
    if (profileSection) {
      profileSection.style.display = 'block';
      const imgEl = document.getElementById('profileCardImg');
      const nameEl = document.getElementById('profileCardName');
      const occEl = document.getElementById('profileCardOccupation');
      const idEl = document.getElementById('profileCardId');
      const deptEl = document.getElementById('profileCardDept');
      const dobEl = document.getElementById('profileCardDob');

      if (imgEl) imgEl.src = currentStudent.photo_url || 'assets/default_snack.svg';
      if (nameEl) nameEl.textContent = currentStudent.name;
      if (occEl) occEl.textContent = currentStudent.occupation || 'Student';
      if (idEl) idEl.textContent = currentStudent.student_id;
      if (deptEl) deptEl.textContent = currentStudent.department;
      if (dobEl) dobEl.textContent = currentStudent.dob ? new Date(currentStudent.dob).toLocaleDateString([], { year: 'numeric', month: 'long', day: 'numeric' }) : 'Not specified';
    }
  } else {
    authNavContainer.innerHTML = `
      <button class="btn btn-primary btn-sm" id="openLoginModalBtn">
        👤 Student Login
      </button>
    `;
    document.getElementById('openLoginModalBtn')?.addEventListener('click', () => {
      switchToLoginTab();
      openModal(authModal);
    });

    if (profileSection) {
      profileSection.style.display = 'none';
    }
  }
}

function logoutStudent() {
  saveStudentSession(null);
  showToast('Logged out successfully.', 'info');
}

function switchToLoginTab() {
  tabLoginBtn?.classList.add('active');
  tabRegisterBtn?.classList.remove('active');
  if (studentLoginForm) studentLoginForm.style.display = 'block';
  if (studentRegisterForm) studentRegisterForm.style.display = 'none';
}

function switchToRegisterTab() {
  tabRegisterBtn?.classList.add('active');
  tabLoginBtn?.classList.remove('active');
  if (studentRegisterForm) studentRegisterForm.style.display = 'block';
  if (studentLoginForm) studentLoginForm.style.display = 'none';
}

// Fetch Snacks Menu
async function fetchSnacks() {
  try {
    const res = await fetch(`${API_BASE}/snacks`);
    const data = await res.json();
    if (data.success) {
      snacksList = data.snacks;
      renderSnacks();
    } else {
      showToast(data.error || 'Failed to load snacks.', 'error');
    }
  } catch (err) {
    console.error(err);
    showToast('Cannot connect to server. Is backend running?', 'error');
  }
}

// Render Snacks cards
function renderSnacks() {
  if (!snacksGrid) return;

  const filtered = snacksList.filter(snack => {
    const matchCategory = activeCategory === 'all' || snack.category.toLowerCase() === activeCategory.toLowerCase();
    const matchSearch = !searchQuery || snack.name.toLowerCase().includes(searchQuery) || (snack.description && snack.description.toLowerCase().includes(searchQuery));
    return matchCategory && matchSearch;
  });

  if (filtered.length === 0) {
    snacksGrid.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 3rem 1rem; color: var(--text-muted);">
        <div style="font-size: 3rem; margin-bottom: 0.5rem;">🍽️</div>
        <h3>No Snacks Found</h3>
        <p>Try clearing your search query or selecting another category.</p>
      </div>
    `;
    return;
  }

  snacksGrid.innerHTML = filtered.map(snack => {
    const isOutOfStock = snack.stock <= 0 || snack.is_available === 0;
    const qtyInCart = cart[snack.id]?.quantity || 0;

    return `
      <div class="snack-card ${isOutOfStock ? 'out-of-stock' : ''}">
        <div class="snack-img-wrap">
          <img src="${snack.image_url || 'assets/default_snack.svg'}" alt="${snack.name}" class="snack-img" onerror="this.src='assets/default_snack.svg'">
          <span class="snack-badge">${snack.category}</span>
          ${isOutOfStock ? '<span class="stock-status out">Sold Out</span>' : `<span class="stock-status in">${snack.stock} Left</span>`}
        </div>
        <div class="snack-details">
          <h3 class="snack-title">${snack.name}</h3>
          <div class="snack-price">₹${snack.price}</div>
          <p class="snack-desc">${snack.description || 'Delicious freshly made college canteen snack.'}</p>
          
          <div class="snack-actions">
            ${isOutOfStock ? `
              <button class="btn btn-secondary btn-block" disabled>Sold Out</button>
            ` : qtyInCart > 0 ? `
              <div class="qty-control-inline" style="display: flex; align-items: center; justify-content: space-between; width: 100%; background: var(--bg-card-hover); padding: 0.25rem 0.5rem; border-radius: var(--radius-sm); border: 1px solid var(--border-color);">
                <button class="btn-qty" onclick="changeQuantity(${snack.id}, -1)">−</button>
                <span style="font-weight: 700; color: var(--primary); font-size: 1.1rem;">${qtyInCart}</span>
                <button class="btn-qty" onclick="changeQuantity(${snack.id}, 1)" ${qtyInCart >= snack.stock ? 'disabled' : ''}>+</button>
              </div>
            ` : `
              <button class="btn btn-primary btn-block" onclick="addToCart(${snack.id})">
                🛒 Add to Cart
              </button>
            `}
          </div>
        </div>
      </div>
    `;
  }).join('');
}

// Cart Management
window.addToCart = function(snackId) {
  const snack = snacksList.find(s => s.id === snackId);
  if (!snack) return;

  if (snack.stock <= 0) {
    showToast(`${snack.name} is currently out of stock.`, 'error');
    return;
  }

  if (!cart[snackId]) {
    cart[snackId] = { snack, quantity: 1 };
  } else {
    if (cart[snackId].quantity < snack.stock) {
      cart[snackId].quantity += 1;
    } else {
      showToast(`Only ${snack.stock} available in stock.`, 'info');
      return;
    }
  }
  saveCartSession();
  renderSnacks();
  showToast(`Added ${snack.name} to cart.`, 'success');
};

window.changeQuantity = function(snackId, delta) {
  if (!cart[snackId]) return;
  const item = cart[snackId];
  const newQty = item.quantity + delta;

  if (newQty <= 0) {
    delete cart[snackId];
  } else if (newQty > item.snack.stock) {
    showToast(`Only ${item.snack.stock} available in stock.`, 'info');
    return;
  } else {
    item.quantity = newQty;
  }
  saveCartSession();
  renderSnacks();
};

window.removeFromCart = function(snackId) {
  if (cart[snackId]) {
    delete cart[snackId];
    saveCartSession();
    renderSnacks();
    showToast('Item removed from cart.', 'info');
  }
};

function updateCartUI() {
  const items = Object.values(cart);
  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce((sum, item) => sum + (item.quantity * item.snack.price), 0);

  if (cartBadge) {
    cartBadge.textContent = totalCount;
    cartBadge.style.display = totalCount > 0 ? 'inline-block' : 'none';
  }

  if (cartSubtotalEl) cartSubtotalEl.textContent = `₹${subtotal.toFixed(2)}`;
  if (cartTotalEl) cartTotalEl.textContent = `₹${subtotal.toFixed(2)}`;

  if (checkoutBtn) {
    checkoutBtn.disabled = totalCount === 0;
  }

  if (!cartItemsList) return;

  if (items.length === 0) {
    cartItemsList.innerHTML = `
      <div style="text-align: center; padding: 3rem 1rem; color: var(--text-muted);">
        <div style="font-size: 3rem; margin-bottom: 0.5rem;">🛒</div>
        <h3>Your Cart is Empty</h3>
        <p>Explore snacks from the menu and pre-book before stock finishes!</p>
      </div>
    `;
    return;
  }

  cartItemsList.innerHTML = items.map(({ snack, quantity }) => `
    <div class="cart-item">
      <img src="${snack.image_url || 'assets/default_snack.svg'}" alt="${snack.name}" class="cart-item-img" onerror="this.src='assets/default_snack.svg'">
      <div class="cart-item-info">
        <div class="cart-item-title">${snack.name}</div>
        <div class="cart-item-price">₹${snack.price} &times; ${quantity} = <strong>₹${quantity * snack.price}</strong></div>
      </div>
      <div class="cart-item-qty">
        <button class="btn-qty" onclick="changeQuantity(${snack.id}, -1)">−</button>
        <span style="font-weight: bold; width: 20px; text-align: center;">${quantity}</span>
        <button class="btn-qty" onclick="changeQuantity(${snack.id}, 1)" ${quantity >= snack.stock ? 'disabled' : ''}>+</button>
      </div>
      <button class="btn-remove" onclick="removeFromCart(${snack.id})" title="Remove item">&times;</button>
    </div>
  `).join('');
}

// Checkout & Pre-booking confirmation
async function handleCheckout() {
  if (!currentStudent) {
    showToast('Please login as a student to confirm pre-booking.', 'info');
    closeCart();
    switchToLoginTab();
    openModal(authModal);
    return;
  }

  const items = Object.values(cart).map(item => ({
    snackId: item.snack.id,
    quantity: item.quantity
  }));

  if (items.length === 0) {
    showToast('Your cart is empty.', 'error');
    return;
  }

  try {
    checkoutBtn.disabled = true;
    checkoutBtn.textContent = 'Booking...';

    const res = await fetch(`${API_BASE}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentId: currentStudent.student_id,
        items
      })
    });

    const data = await res.json();
    if (data.success) {
      showToast('Snacks Pre-Booked! Please collect within 1 hour.', 'success');
      latestBookingId = data.order.booking_id;
      cart = {};
      saveCartSession();
      renderSnacks();
      closeCart();
      fetchSnacks(); // Refresh remaining stock
      renderBookingsSection();

      // Show confirmation modal with 1-hour expiry
      if (confirmedBookingId) confirmedBookingId.textContent = data.order.booking_id;
      if (confirmedAmount) confirmedAmount.textContent = `₹${data.order.total_amount}`;
      const expiryEl = document.getElementById('confirmedExpiryText');
      if (expiryEl && data.order.expires_at) {
        const expTime = new Date(data.order.expires_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        expiryEl.textContent = `Collect before ${expTime} (Within 1 Hour)`;
      }
      openModal(orderConfirmModal);
    } else {
      showToast(data.error || 'Failed to place booking.', 'error');
    }
  } catch (err) {
    console.error(err);
    showToast('Server connection failed.', 'error');
  } finally {
    checkoutBtn.disabled = false;
    checkoutBtn.textContent = '⚡ Confirm Pre-Booking';
  }
}

// Student Bookings History
async function renderBookingsSection() {
  if (!bookingsListContainer) return;

  if (!currentStudent) {
    bookingsListContainer.innerHTML = `
      <div style="text-align: center; padding: 2.5rem 1rem; background: var(--bg-card); border-radius: var(--radius-md); border: 1px dashed var(--border-color);">
        <div style="font-size: 2.5rem; margin-bottom: 0.5rem;">🔒</div>
        <h3 style="margin-bottom: 0.5rem;">Login to View Your Pre-Bookings</h3>
        <p style="color: var(--text-muted); margin-bottom: 1.25rem;">Log in with your Student ID to track your pre-booked snacks and view your digital bills.</p>
        <button class="btn btn-primary" onclick="switchToLoginTab(); openModal(authModal);">
          👤 Student Login / Register
        </button>
      </div>
    `;
    return;
  }

  try {
    bookingsListContainer.innerHTML = `<div style="text-align: center; padding: 2rem; color: var(--text-muted);">Loading bookings...</div>`;
    const res = await fetch(`${API_BASE}/student/orders?studentId=${encodeURIComponent(currentStudent.student_id)}`);
    const data = await res.json();

    if (!data.success || !data.orders || data.orders.length === 0) {
      bookingsListContainer.innerHTML = `
        <div style="text-align: center; padding: 2.5rem 1rem; background: var(--bg-card); border-radius: var(--radius-md); border: 1px dashed var(--border-color);">
          <div style="font-size: 2.5rem; margin-bottom: 0.5rem;">📋</div>
          <h3 style="margin-bottom: 0.5rem;">No Pre-Bookings Found for ${currentStudent.name}</h3>
          <p style="color: var(--text-muted); margin-bottom: 1rem;">Select items from the menu above and click "Confirm Pre-Booking" to skip the counter queue!</p>
        </div>
      `;
      return;
    }

    bookingsListContainer.innerHTML = `
      <div class="orders-grid">
        ${data.orders.map(order => {
          const isPaid = order.payment_status === 'Paid';
          return `
            <div class="order-card">
              <div class="order-card-header">
                <div>
                  <span class="booking-id-pill">${order.booking_id}</span>
                  <div class="order-date">${new Date(order.created_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</div>
                  ${order.expires_at ? `
                    <div style="font-size: 0.75rem; color: #f87171; font-weight: 600; margin-top: 3px;">
                      ⏳ Collect before: ${new Date(order.expires_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} (within 1 hr)
                    </div>
                  ` : ''}
                </div>
                <div style="text-align: right;">
                  <span class="badge ${isPaid ? 'badge-success' : 'badge-warning'}">
                    ${isPaid ? '✅ Paid' : '⏳ Pending Payment'}
                  </span>
                  <div style="font-size: 0.8rem; color: var(--text-muted); margin-top: 0.25rem;">
                    Status: <strong>${order.order_status}</strong>
                  </div>
                </div>
              </div>

              <div class="order-items-list">
                ${order.items.map(item => `
                  <div class="order-item-row">
                    <span>${item.snack_name} &times; ${item.quantity}</span>
                    <span>₹${item.subtotal}</span>
                  </div>
                `).join('')}
              </div>

              <div class="order-card-footer">
                <div>
                  <div style="font-size: 0.75rem; color: var(--text-muted);">Payment: ${order.payment_method}</div>
                  <div class="order-total">Total: ₹${order.total_amount}</div>
                </div>
                <button class="btn btn-secondary btn-sm" onclick="showReceiptModal('${order.booking_id}')">
                  🧾 View Digital Bill
                </button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  } catch (err) {
    console.error(err);
    bookingsListContainer.innerHTML = `<div style="color: #ef4444; padding: 1rem;">Failed to load bookings from server.</div>`;
  }
}

// Digital Bill Receipt
window.showReceiptModal = async function(bookingId) {
  try {
    const res = await fetch(`${API_BASE}/orders/${bookingId}`);
    const data = await res.json();
    if (!data.success) {
      showToast('Failed to load bill receipt.', 'error');
      return;
    }

    const order = data.order;
    const isPaid = order.payment_status === 'Paid';

    // Populate receipt fields matching index.html
    const bId = document.getElementById('receiptBookingId');
    const dTime = document.getElementById('receiptDateTime');
    const sName = document.getElementById('receiptStudentName');
    const sId = document.getElementById('receiptStudentID');
    const gTotal = document.getElementById('receiptGrandTotal');
    const itemsBody = document.getElementById('receiptItemsBody');
    const stampText = document.getElementById('receiptStampText');
    const verifiedBy = document.getElementById('receiptVerifiedByText');
    const receiptExpiresAt = document.getElementById('receiptExpiresAt');

    if (bId) bId.textContent = order.booking_id;
    if (dTime) dTime.textContent = new Date(order.created_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' });
    if (receiptExpiresAt && order.expires_at) {
      receiptExpiresAt.textContent = new Date(order.expires_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' (1 hr window)';
    }
    if (sName) sName.textContent = order.student_name;
    if (sId) sId.textContent = `${order.student_id} / ${order.student_dept}`;
    if (gTotal) gTotal.textContent = `₹${order.total_amount}`;

    if (itemsBody) {
      itemsBody.innerHTML = order.items.map(item => `
        <tr>
          <td>${item.snack_name}</td>
          <td style="text-align: center;">${item.quantity}</td>
          <td class="text-right">₹${item.unit_price}</td>
          <td class="text-right">₹${item.subtotal}</td>
        </tr>
      `).join('');
    }

    if (stampText) {
      stampText.textContent = isPaid ? 'PAID IN CASH' : 'PAYMENT PENDING';
      stampText.style.borderColor = isPaid ? '#22c55e' : '#ef4444';
      stampText.style.color = isPaid ? '#22c55e' : '#ef4444';
    }

    if (verifiedBy) {
      verifiedBy.textContent = isPaid 
        ? `Payment Method: Cash at Counter • Verified by: ${order.cash_received_by || 'Canteen Admin'}`
        : `Payment Method: Cash at Counter • Status: Pending Verification at Counter`;
    }

    openModal(receiptModal);
  } catch (err) {
    console.error(err);
    showToast('Failed to retrieve receipt details.', 'error');
  }
};

// Modal and drawer controllers
function openModal(modal) {
  if (modal) modal.classList.add('active');
}

function closeModal(modal) {
  if (modal) modal.classList.remove('active');
}

function openCart() {
  if (cartOverlay) cartOverlay.classList.add('active');
}

function closeCart() {
  if (cartOverlay) cartOverlay.classList.remove('active');
}

// Setup Event Listeners
function setupEventListeners() {
  // Cart toggle
  openCartBtn?.addEventListener('click', openCart);
  closeCartBtn?.addEventListener('click', closeCart);
  cartOverlay?.addEventListener('click', (e) => {
    if (e.target === cartOverlay) closeCart();
  });

  // Search input
  snackSearchInput?.addEventListener('input', (e) => {
    searchQuery = e.target.value.toLowerCase().trim();
    renderSnacks();
  });

  // Category filter pills
  categoryPills.forEach(pill => {
    pill.addEventListener('click', () => {
      categoryPills.forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      activeCategory = pill.dataset.category;
      renderSnacks();
    });
  });

  // Auth Modal Buttons
  tabLoginBtn?.addEventListener('click', switchToLoginTab);
  tabRegisterBtn?.addEventListener('click', switchToRegisterTab);

  // Close modals
  closeAuthModalBtn?.addEventListener('click', () => closeModal(authModal));
  closeReceiptModalBtn?.addEventListener('click', () => closeModal(receiptModal));
  closeReceiptBtn?.addEventListener('click', () => closeModal(receiptModal));
  closeConfirmModalBtn?.addEventListener('click', () => closeModal(orderConfirmModal));
  closeConfirmBtn?.addEventListener('click', () => closeModal(orderConfirmModal));

  viewConfirmedBillBtn?.addEventListener('click', () => {
    closeModal(orderConfirmModal);
    if (latestBookingId) {
      showReceiptModal(latestBookingId);
    }
  });

  // Refresh Bookings
  refreshBookingsBtn?.addEventListener('click', () => {
    renderBookingsSection();
    showToast('Bookings refreshed.', 'info');
  });

  // Demo credentials shortcut
  fillDemoStudentBtn?.addEventListener('click', () => {
    document.getElementById('loginStudentId').value = 'STU101';
    document.getElementById('loginPassword').value = 'student123';
  });

  // Login Form Submission
  studentLoginForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const studentId = document.getElementById('loginStudentId').value.trim();
    const password = document.getElementById('loginPassword').value;

    try {
      const res = await fetch(`${API_BASE}/student/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId, password })
      });
      const data = await res.json();
      if (data.success) {
        saveStudentSession(data.student);
        closeModal(authModal);
        showToast(`Welcome back, ${data.student.name}!`, 'success');
        renderBookingsSection();
      } else {
        showToast(data.error || 'Login failed.', 'error');
      }
    } catch (err) {
      showToast('Cannot connect to server.', 'error');
    }
  });

  // Register Form Submission
  studentRegisterForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const studentId = document.getElementById('regStudentId').value.trim();
    const name = document.getElementById('regName').value.trim();
    const department = document.getElementById('regDepartment').value;
    const dob = document.getElementById('regDob')?.value || null;
    const occupation = document.getElementById('regOccupation')?.value.trim() || 'Student';
    const photoUrl = document.getElementById('regPhotoUrl')?.value.trim() || null;
    const password = document.getElementById('regPassword').value;

    try {
      const res = await fetch(`${API_BASE}/student/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId, name, department, dob, occupation, photoUrl, password })
      });
      const data = await res.json();
      if (data.success) {
        saveStudentSession(data.student);
        closeModal(authModal);
        showToast('Registration successful! Welcome to Smart Canteen.', 'success');
        renderBookingsSection();
      } else {
        showToast(data.error || 'Registration failed.', 'error');
      }
    } catch (err) {
      showToast('Server connection failed.', 'error');
    }
  });

  // Helper: compress/resize uploaded image to under ~300x300 so uploads are fast & never reset connection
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

  // Photo file upload helper for registration & edit profile
  const regPhotoFile = document.getElementById('regPhotoFile');
  const regPhotoPreview = document.getElementById('regPhotoPreview');
  const regPhotoUrl = document.getElementById('regPhotoUrl');

  regPhotoFile?.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (file) {
      const compressedDataUrl = await resizeImageFile(file);
      if (regPhotoPreview) regPhotoPreview.src = compressedDataUrl;
      if (regPhotoUrl) regPhotoUrl.value = compressedDataUrl;
    }
  });

  const editProfPhotoFile = document.getElementById('editProfPhotoFile');
  const editProfPhotoPreview = document.getElementById('editProfPhotoPreview');
  const editProfPhotoUrl = document.getElementById('editProfPhotoUrl');

  editProfPhotoFile?.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (file) {
      const compressedDataUrl = await resizeImageFile(file);
      if (editProfPhotoPreview) editProfPhotoPreview.src = compressedDataUrl;
      if (editProfPhotoUrl) editProfPhotoUrl.value = compressedDataUrl;
    }
  });

  editProfPhotoUrl?.addEventListener('input', (e) => {
    if (editProfPhotoPreview && e.target.value.trim()) {
      editProfPhotoPreview.src = e.target.value.trim();
    }
  });

  regPhotoUrl?.addEventListener('input', (e) => {
    if (regPhotoPreview && e.target.value.trim()) {
      regPhotoPreview.src = e.target.value.trim();
    }
  });

  // Edit Profile Form and Modal
  const editProfileModal = document.getElementById('editProfileModal');
  const editProfileForm = document.getElementById('editProfileForm');
  const editProfileBtn = document.getElementById('editProfileBtn');
  const closeEditProfileModalBtn = document.getElementById('closeEditProfileModalBtn');

  editProfileBtn?.addEventListener('click', () => {
    if (!currentStudent) return;
    document.getElementById('editProfName').value = currentStudent.name || '';
    document.getElementById('editProfDept').value = currentStudent.department || '';
    document.getElementById('editProfDob').value = currentStudent.dob || '2004-05-15';
    document.getElementById('editProfOccupation').value = currentStudent.occupation || 'Student';
    document.getElementById('editProfPhotoUrl').value = currentStudent.photo_url || '';
    if (editProfPhotoPreview) editProfPhotoPreview.src = currentStudent.photo_url || 'assets/default_snack.svg';
    openModal(editProfileModal);
  });

  closeEditProfileModalBtn?.addEventListener('click', () => closeModal(editProfileModal));

  editProfileForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentStudent) return;

    const payload = {
      studentId: currentStudent.student_id,
      name: document.getElementById('editProfName').value.trim(),
      department: document.getElementById('editProfDept').value.trim(),
      dob: document.getElementById('editProfDob').value,
      occupation: document.getElementById('editProfOccupation').value.trim(),
      photo_url: document.getElementById('editProfPhotoUrl').value.trim() || null
    };

    try {
      const res = await fetch(`${API_BASE}/student/profile`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        saveStudentSession(data.student);
        closeModal(editProfileModal);
        showToast('Profile updated successfully!', 'success');
      } else {
        showToast(data.error || 'Failed to update profile.', 'error');
      }
    } catch (err) {
      showToast('Server error.', 'error');
    }
  });

  // Checkout button
  checkoutBtn?.addEventListener('click', handleCheckout);

  // Print Bill
  printReceiptBtn?.addEventListener('click', () => {
    window.print();
  });
}
