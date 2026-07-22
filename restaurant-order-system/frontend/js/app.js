/* ===================================================================
   CHEF ROCHA — app.js
   Handles: tab navigation, menu loading, form validation, total
   calculation, order submission, dashboard rendering, status updates.
   =================================================================== */

// Point this at your backend location. With XAMPP, if this project
// folder is placed inside htdocs/restaurant-order-system, the default
// below will work as-is.
const API_BASE = "http://localhost/restaurant-order-system/backend/api";

let menuItemsCache = [];

// ---------------------------------------------------------------
// TAB NAVIGATION
// ---------------------------------------------------------------
const tabButtons = document.querySelectorAll(".tab-btn");
const tabPanels = document.querySelectorAll(".tab-panel");

tabButtons.forEach(btn => {
  btn.addEventListener("click", () => {
    tabButtons.forEach(b => { b.classList.remove("active"); b.setAttribute("aria-selected", "false"); });
    tabPanels.forEach(p => p.classList.remove("active"));

    btn.classList.add("active");
    btn.setAttribute("aria-selected", "true");
    document.getElementById(btn.dataset.tab).classList.add("active");

    if (btn.dataset.tab === "dashboard") {
      loadOrders();
    }
  });
});

// ---------------------------------------------------------------
// TOAST NOTIFICATIONS
// ---------------------------------------------------------------
function showToast(message, type = "success") {
  const container = document.getElementById("toastContainer");
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 4000);
}

// ---------------------------------------------------------------
// LOAD MENU ITEMS (GET /menu_items.php)
// ---------------------------------------------------------------
async function loadMenuItems() {
  const listEl = document.getElementById("menuItemsList");
  try {
    const res = await fetch(`${API_BASE}/menu_items.php`);
    if (!res.ok) throw new Error(`Server responded with ${res.status}`);
    const result = await res.json();

    if (!result.success) throw new Error(result.message || "Failed to load menu.");

    menuItemsCache = result.data;
    renderMenuItems(menuItemsCache);
  } catch (err) {
    listEl.innerHTML = `<p class="loading-text">Could not load menu: ${escapeHtml(err.message)}. Is the PHP server running?</p>`;
  }
}

function renderMenuItems(items) {
  const listEl = document.getElementById("menuItemsList");
  if (!items.length) {
    listEl.innerHTML = `<p class="loading-text">No menu items available.</p>`;
    return;
  }

  listEl.innerHTML = items.map(item => `
    <div class="menu-item-row">
      <input type="checkbox" class="item-checkbox" data-id="${item.id}" data-price="${item.price}" id="item-${item.id}">
      <label for="item-${item.id}" style="text-transform:none;letter-spacing:normal;font-weight:400;">
        <span class="item-name">${escapeHtml(item.name)}</span>
        <span class="item-category">${escapeHtml(item.category)}</span>
      </label>
      <span class="item-price">₱${parseFloat(item.price).toFixed(2)}</span>
      <input type="number" min="1" value="1" class="qty-input" data-id="${item.id}" disabled>
    </div>
  `).join("");

  // enable qty input only when checkbox is checked, and recompute total
  listEl.querySelectorAll(".item-checkbox").forEach(cb => {
    cb.addEventListener("change", () => {
      const qtyInput = listEl.querySelector(`.qty-input[data-id="${cb.dataset.id}"]`);
      qtyInput.disabled = !cb.checked;
      recalculateTotal();
    });
  });
  listEl.querySelectorAll(".qty-input").forEach(input => {
    input.addEventListener("input", recalculateTotal);
  });
}

// ---------------------------------------------------------------
// AUTO-CALCULATE TOTAL
// ---------------------------------------------------------------
function recalculateTotal() {
  const listEl = document.getElementById("menuItemsList");
  let total = 0;
  listEl.querySelectorAll(".item-checkbox:checked").forEach(cb => {
    const price = parseFloat(cb.dataset.price);
    const qtyInput = listEl.querySelector(`.qty-input[data-id="${cb.dataset.id}"]`);
    const qty = Math.max(1, parseInt(qtyInput.value) || 1);
    total += price * qty;
  });
  document.getElementById("totalAmount").textContent = `₱${total.toFixed(2)}`;
  return total;
}

function getSelectedItems() {
  const listEl = document.getElementById("menuItemsList");
  const items = [];
  listEl.querySelectorAll(".item-checkbox:checked").forEach(cb => {
    const qtyInput = listEl.querySelector(`.qty-input[data-id="${cb.dataset.id}"]`);
    items.push({
      menu_item_id: parseInt(cb.dataset.id),
      quantity: Math.max(1, parseInt(qtyInput.value) || 1)
    });
  });
  return items;
}

// ---------------------------------------------------------------
// FORM VALIDATION
// ---------------------------------------------------------------
function setFieldError(fieldId, message) {
  const errEl = document.getElementById(`err-${fieldId}`);
  const inputEl = document.getElementById(fieldId);
  if (errEl) errEl.textContent = message;
  if (inputEl) inputEl.classList.toggle("invalid", !!message);
}

function validateForm() {
  let isValid = true;

  const name = document.getElementById("customerName").value.trim();
  if (!name) {
    setFieldError("customerName", "Customer name is required.");
    isValid = false;
  } else {
    setFieldError("customerName", "");
  }

  const email = document.getElementById("customerEmail").value.trim();
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (email && !emailPattern.test(email)) {
    setFieldError("customerEmail", "Enter a valid email address.");
    isValid = false;
  } else {
    setFieldError("customerEmail", "");
  }

  const table = document.getElementById("tableNumber").value;
  if (!table || parseInt(table) <= 0) {
    setFieldError("tableNumber", "Enter a valid table number.");
    isValid = false;
  } else {
    setFieldError("tableNumber", "");
  }

  const selectedItems = getSelectedItems();
  const itemsErrEl = document.getElementById("err-items");
  if (selectedItems.length === 0) {
    itemsErrEl.textContent = "Select at least one menu item.";
    isValid = false;
  } else {
    itemsErrEl.textContent = "";
  }

  return isValid;
}

// ---------------------------------------------------------------
// SUBMIT ORDER (POST /orders.php)
// ---------------------------------------------------------------
const orderForm = document.getElementById("orderForm");
const submitBtn = document.getElementById("submitOrderBtn");
const feedbackEl = document.getElementById("formFeedback");

orderForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  feedbackEl.textContent = "";
  feedbackEl.className = "form-feedback";

  if (!validateForm()) {
    feedbackEl.textContent = "Please fix the errors above.";
    feedbackEl.classList.add("error");
    return;
  }

  const payload = {
    customer_name: document.getElementById("customerName").value.trim(),
    email: document.getElementById("customerEmail").value.trim(),
    phone: document.getElementById("customerPhone").value.trim(),
    table_number: parseInt(document.getElementById("tableNumber").value),
    special_instructions: document.getElementById("specialInstructions").value.trim(),
    items: getSelectedItems()
  };

  setLoading(true);

  try {
    const res = await fetch(`${API_BASE}/orders.php`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    const result = await res.json();

    if (!res.ok || !result.success) {
      throw new Error(result.message || `Request failed with status ${res.status}`);
    }

    feedbackEl.textContent = `Order #${result.data.order_id} fired to the kitchen!`;
    feedbackEl.classList.add("success");
    showToast(`Order #${result.data.order_id} created successfully.`, "success");
    orderForm.reset();
    renderMenuItems(menuItemsCache); // reset checkboxes/qty
    recalculateTotal();

  } catch (err) {
    feedbackEl.textContent = err.message;
    feedbackEl.classList.add("error");
    showToast(`Error: ${err.message}`, "error");
  } finally {
    setLoading(false);
  }
});

function setLoading(isLoading) {
  submitBtn.disabled = isLoading;
  submitBtn.querySelector(".btn-text").textContent = isLoading ? "Sending…" : "Fire the Order";
  submitBtn.querySelector(".btn-spinner").hidden = !isLoading;
}

// ---------------------------------------------------------------
// DASHBOARD: LOAD ALL ORDERS (GET /orders.php)
// ---------------------------------------------------------------
const STATUS_FLOW = ["Pending", "Preparing", "Served", "Completed"];

async function loadOrders() {
  const grid = document.getElementById("ordersGrid");
  const msgEl = document.getElementById("dashboardMessage");
  msgEl.textContent = "Loading orders…";
  grid.innerHTML = "";

  try {
    const res = await fetch(`${API_BASE}/orders.php`);
    if (!res.ok) throw new Error(`Server responded with ${res.status}`);
    const result = await res.json();

    if (!result.success) throw new Error(result.message || "Failed to load orders.");

    msgEl.textContent = result.data.length ? "" : "No orders yet — place one from the New Order tab.";
    renderOrders(result.data);

  } catch (err) {
    msgEl.textContent = `Could not load orders: ${err.message}. Is the PHP server running?`;
  }
}

function renderOrders(orders) {
  const grid = document.getElementById("ordersGrid");
  grid.innerHTML = orders.map(order => {
    const statusClass = order.status.toLowerCase();
    const nextStatusIndex = STATUS_FLOW.indexOf(order.status) + 1;
    const nextStatus = STATUS_FLOW[nextStatusIndex];

    const itemsHtml = (order.items || []).map(it => `
      <div><span>${escapeHtml(it.item_name)} × ${it.quantity}</span><span>₱${parseFloat(it.subtotal).toFixed(2)}</span></div>
    `).join("");

    return `
      <div class="order-card" data-order-id="${order.id}">
        <div class="order-card-top">
          <div>
            <div class="order-id">ORDER #${String(order.id).padStart(4, "0")}</div>
            <div class="order-table">Table ${escapeHtml(String(order.table_number))}</div>
          </div>
          <span class="status-badge ${statusClass}">${escapeHtml(order.status)}</span>
        </div>
        <div class="order-customer">${escapeHtml(order.customer_name)}</div>
        <div class="order-items-list">${itemsHtml || "<div>No items on record</div>"}</div>
        <div class="order-total"><span>Total</span><span>₱${parseFloat(order.total_amount).toFixed(2)}</span></div>
        ${order.special_instructions ? `<div class="order-instructions">"${escapeHtml(order.special_instructions)}"</div>` : ""}
        <div class="order-actions">
          ${nextStatus ? `<button class="status-btn" data-action="advance" data-id="${order.id}" data-next="${nextStatus}">Mark ${nextStatus}</button>` : `<button class="status-btn" disabled>Completed</button>`}
        </div>
        <button class="cancel-btn" data-action="cancel" data-id="${order.id}">Cancel order</button>
      </div>
    `;
  }).join("");

  // attach handlers
  grid.querySelectorAll('[data-action="advance"]').forEach(btn => {
    btn.addEventListener("click", () => updateOrderStatus(btn.dataset.id, btn.dataset.next));
  });
  grid.querySelectorAll('[data-action="cancel"]').forEach(btn => {
    btn.addEventListener("click", () => cancelOrder(btn.dataset.id));
  });
}

// ---------------------------------------------------------------
// UPDATE ORDER STATUS (PUT /orders.php?id=X)
// ---------------------------------------------------------------
async function updateOrderStatus(orderId, newStatus) {
  try {
    const res = await fetch(`${API_BASE}/orders.php?id=${orderId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: newStatus })
    });
    const result = await res.json();

    if (!res.ok || !result.success) {
      throw new Error(result.message || `Request failed with status ${res.status}`);
    }

    showToast(`Order #${orderId} marked ${newStatus}.`, "success");
    loadOrders(); // real-time refresh
  } catch (err) {
    showToast(`Could not update order #${orderId}: ${err.message}`, "error");
  }
}

// ---------------------------------------------------------------
// CANCEL / DELETE ORDER (DELETE /orders.php?id=X)
// ---------------------------------------------------------------
async function cancelOrder(orderId) {
  if (!confirm(`Cancel order #${orderId}? This cannot be undone.`)) return;

  try {
    const res = await fetch(`${API_BASE}/orders.php?id=${orderId}`, { method: "DELETE" });
    const result = await res.json();

    if (!res.ok || !result.success) {
      throw new Error(result.message || `Request failed with status ${res.status}`);
    }

    showToast(`Order #${orderId} cancelled.`, "success");
    loadOrders();
  } catch (err) {
    showToast(`Could not cancel order #${orderId}: ${err.message}`, "error");
  }
}

// ---------------------------------------------------------------
// UTIL
// ---------------------------------------------------------------
function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML;
}

// ---------------------------------------------------------------
// INIT
// ---------------------------------------------------------------
document.getElementById("refreshBtn").addEventListener("click", loadOrders);
loadMenuItems();
