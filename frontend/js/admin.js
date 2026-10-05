/**
 * Sntino Cleaners — Staff Admin Dashboard Logic
 */

let currentQuery = "";
let currentStatus = "all";
let currentPage = 1;

document.addEventListener("DOMContentLoaded", async () => {
  const token = getAuthToken();
  const user = getStoredUser();

  if (!token || !user || user.role !== "admin") {
    alert("Access restricted to staff. Please sign in with an admin account.");
    window.location.href = "/login.html?next=admin.html";
    return;
  }

  await loadAdminDashboard();

  // Search input with debounce
  const searchInput = document.getElementById("admin-search");
  let debounceTimeout = null;
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      clearTimeout(debounceTimeout);
      debounceTimeout = setTimeout(() => {
        currentQuery = e.target.value.trim();
        currentPage = 1;
        loadAdminDashboard();
      }, 300);
    });
  }
});

async function setStatusFilter(status) {
  currentStatus = status;
  currentPage = 1;

  // Update active pill
  document.querySelectorAll(".filter-pill").forEach(el => {
    el.classList.toggle("active", el.dataset.status === status);
  });

  await loadAdminDashboard();
}

async function loadAdminDashboard() {
  const loadingEl = document.getElementById("admin-loading");
  const tableBody = document.getElementById("orders-table-body");
  const emptyEl = document.getElementById("admin-empty");

  if (loadingEl) loadingEl.style.display = "block";
  if (emptyEl) emptyEl.style.display = "none";

  try {
    const params = new URLSearchParams({
      page: currentPage,
      per_page: 25,
    });
    if (currentQuery) params.set("q", currentQuery);
    if (currentStatus && currentStatus !== "all") params.set("status", currentStatus);

    const res = await apiRequest(`/admin/dashboard?${params.toString()}`);
    if (loadingEl) loadingEl.style.display = "none";

    // 1. Update Stat Cards
    renderStats(res.stats);

    // 2. Render Orders Table
    if (!res.orders || res.orders.length === 0) {
      tableBody.innerHTML = "";
      if (emptyEl) emptyEl.style.display = "block";
      document.getElementById("pagination-controls").style.display = "none";
      return;
    }

    tableBody.innerHTML = res.orders.map(o => `
      <tr>
        <td>
          <strong>${o.order_no}</strong>
          <div style="font-size: 0.8rem; color: var(--text-muted);">${formatDate(o.created_at)}</div>
        </td>
        <td>
          <div style="font-weight: 600;">${o.customer?.full_name || 'Customer'}</div>
          <div style="font-size: 0.8rem; color: var(--text-muted);">${o.customer?.phone || ''}</div>
        </td>
        <td>
          <div>${formatDate(o.pickup_date)}</div>
          <div style="font-size: 0.8rem; color: var(--text-muted);">${o.pickup_time_window}</div>
        </td>
        <td>
          ${o.item_count} items · <strong>${formatMoney(o.total_amount)}</strong>
        </td>
        <td>
          <span class="chip chip-${o.status}">${o.status}</span>
        </td>
        <td>
          <button class="btn btn-secondary btn-sm" onclick="openAdminOrderModal('${o.id}')">
            Manage
          </button>
        </td>
      </tr>
    `).join("");

    // 3. Update Pagination
    const paginationEl = document.getElementById("pagination-controls");
    if (paginationEl) {
      paginationEl.style.display = "flex";
      document.getElementById("page-indicator").textContent = `Page ${res.page} of ${res.total_pages} (${res.total_count} orders)`;
      document.getElementById("prev-page-btn").disabled = (res.page <= 1);
      document.getElementById("next-page-btn").disabled = (res.page >= res.total_pages);
    }
  } catch (err) {
    if (loadingEl) loadingEl.style.display = "none";
    console.error("Dashboard error:", err);
  }
}

function renderStats(stats) {
  if (!stats) return;
  document.getElementById("stat-received").textContent = stats.received;
  document.getElementById("stat-cleaning").textContent = stats.cleaning;
  document.getElementById("stat-ready").textContent = stats.ready;
  document.getElementById("stat-delivered").textContent = stats.delivered;
  document.getElementById("stat-new-today").textContent = stats.new_today;
  document.getElementById("stat-total").textContent = stats.total;
}

function changePage(delta) {
  currentPage += delta;
  loadAdminDashboard();
}

async function openAdminOrderModal(orderId) {
  const modal = document.getElementById("admin-order-modal");
  const content = document.getElementById("admin-modal-content");
  modal.classList.add("open");
  content.innerHTML = `<p style="text-align: center; color: var(--text-muted);">Loading order details...</p>`;

  try {
    const o = await apiRequest(`/admin/orders/${orderId}`);

    const nextOptions = {
      received: ["cleaning", "cancelled"],
      cleaning: ["ready", "cancelled"],
      ready: ["delivered", "cancelled"],
      delivered: [],
      cancelled: [],
    };

    const targets = nextOptions[o.status] || [];
    const buttonsHtml = targets.map(t => `
      <button class="btn ${t === 'cancelled' ? 'btn-danger' : 'btn-primary'}" onclick="updateOrderStatus('${o.id}', '${t}')">
        Mark as ${t.toUpperCase()}
      </button>
    `).join(" ");

    content.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
        <h2 style="font-size: 1.3rem; font-weight: 800;">${o.order_no}</h2>
        <span class="chip chip-${o.status}">${o.status}</span>
      </div>

      <div style="background: var(--bg-page); padding: 14px; border-radius: var(--radius-md); margin-bottom: 18px; font-size: 0.9rem;">
        <p><strong>Customer:</strong> ${o.customer?.full_name}</p>
        <p><strong>Phone:</strong> ${o.customer?.phone}</p>
        <p><strong>Email:</strong> ${o.customer?.email || 'None'}</p>
        <p><strong>Address:</strong> ${o.customer?.address || 'None'}</p>
      </div>

      <h4 style="font-size: 0.95rem; font-weight: 700; margin-bottom: 8px;">Order Garments (${o.item_count})</h4>
      <ul style="list-style: none; margin-bottom: 20px; font-size: 0.9rem;">
        ${(o.items || []).map(it => `
          <li style="display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid var(--border-subtle);">
            <span>${it.quantity}× ${it.garment_label} (${it.service_name || 'Service'})</span>
            <span>${formatMoney(it.quantity * it.unit_price)}</span>
          </li>
        `).join("")}
      </ul>

      <div style="border-top: 1px solid var(--border-subtle); padding-top: 18px; margin-top: 18px;">
        <h4 style="font-size: 0.95rem; font-weight: 700; margin-bottom: 12px;">Advance Order Status:</h4>
        <div style="display: flex; gap: 10px; flex-wrap: wrap;">
          ${buttonsHtml || '<p style="color: var(--text-muted); font-size: 0.9rem;">This order is in a terminal state.</p>'}
        </div>
      </div>
    `;
  } catch (err) {
    content.innerHTML = `<p class="alert alert-error">Failed to load order: ${err.message}</p>`;
  }
}

async function updateOrderStatus(orderId, newStatus) {
  if (!confirm(`Are you sure you want to mark this order as ${newStatus.toUpperCase()}?`)) {
    return;
  }

  try {
    await apiRequest(`/admin/orders/${orderId}/status`, {
      method: "POST",
      body: JSON.stringify({ status: newStatus }),
    });

    closeAdminModal();
    await loadAdminDashboard();
  } catch (err) {
    alert(`Could not update status: ${err.message}`);
  }
}

function closeAdminModal() {
  document.getElementById("admin-order-modal").classList.remove("open");
}
