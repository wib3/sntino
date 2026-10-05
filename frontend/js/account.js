/**
 * Sntino Cleaners — Customer Account & Orders Dashboard Logic
 */

document.addEventListener("DOMContentLoaded", async () => {
  const token = getAuthToken();
  if (!token) {
    window.location.href = "/login.html?next=account.html";
    return;
  }

  await loadCustomerProfile();
  await loadCustomerOrders();
});

async function loadCustomerProfile() {
  try {
    const me = await apiRequest("/auth/me");
    const nameEl = document.getElementById("customer-welcome-name");
    if (nameEl) {
      const firstName = (me.customer?.full_name || me.user.email).split(" ")[0];
      nameEl.textContent = firstName;
    }
  } catch (err) {
    console.error("Failed to load profile:", err);
  }
}

async function loadCustomerOrders() {
  const loadingEl = document.getElementById("orders-loading");
  const emptyEl = document.getElementById("orders-empty");
  const listEl = document.getElementById("orders-list");

  try {
    const orders = await apiRequest("/customer/orders");
    if (loadingEl) loadingEl.style.display = "none";

    if (!orders || orders.length === 0) {
      if (emptyEl) emptyEl.style.display = "block";
      return;
    }

    if (listEl) {
      listEl.innerHTML = orders.map(o => `
        <div class="card" style="margin-bottom: 16px; cursor: pointer;" onclick="openOrderDetail('${o.id}')">
          <div style="display: flex; justify-content: space-between; align-items: flex-start;">
            <div>
              <div style="display: flex; align-items: center; gap: 10px;">
                <h3 style="font-size: 1.15rem; font-weight: 800; color: var(--secondary);">${o.order_no}</h3>
                <span class="chip chip-${o.status}">${o.status}</span>
              </div>
              <p style="color: var(--text-muted); font-size: 0.9rem; margin-top: 4px;">
                Pickup: ${formatDate(o.pickup_date)} · ${o.pickup_time_window}
              </p>
              <p style="color: var(--text-light); font-size: 0.85rem; margin-top: 2px;">
                ${o.item_count} ${o.item_count === 1 ? 'garment' : 'garments'} · Total: <strong>${formatMoney(o.total_amount)}</strong>
              </p>
            </div>
            <span style="color: var(--primary); font-weight: 600; font-size: 0.9rem;">View Timeline →</span>
          </div>
        </div>
      `).join("");
      listEl.style.display = "block";
    }
  } catch (err) {
    if (loadingEl) loadingEl.style.display = "none";
    console.error("Failed to load orders:", err);
  }
}

async function openOrderDetail(orderId) {
  const modal = document.getElementById("order-modal");
  const content = document.getElementById("modal-order-content");
  modal.classList.add("open");
  content.innerHTML = `<p style="text-align: center; color: var(--text-muted);">Loading order details...</p>`;

  try {
    const o = await apiRequest(`/customer/orders/${orderId}`);

    // Build timeline dots
    const statuses = ["received", "cleaning", "ready", "delivered"];
    const currentIdx = statuses.indexOf(o.status);

    const timelineHtml = `
      <div class="timeline">
        ${statuses.map((st, i) => {
          let stepClass = "";
          if (o.status === "cancelled") {
            stepClass = (st === "received") ? "completed" : "";
          } else if (i < currentIdx) {
            stepClass = "completed";
          } else if (i === currentIdx) {
            stepClass = "active";
          }
          return `
            <div class="timeline-step ${stepClass}">
              <div class="timeline-dot">${i + 1}</div>
              <span class="timeline-label">${st}</span>
            </div>
          `;
        }).join("")}
      </div>
      ${o.status === 'cancelled' ? '<div class="alert alert-error" style="text-align: center;">This order has been cancelled.</div>' : ''}
    `;

    // Items list
    const itemsHtml = (o.items || []).map(it => `
      <li style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid var(--border-subtle); font-size: 0.9rem;">
        <span><strong>${it.quantity}×</strong> ${it.garment_label} <span style="color: var(--text-muted);">(${it.service_name || 'Service'})</span></span>
        <span>${formatMoney(it.quantity * it.unit_price)}</span>
      </li>
    `).join("");

    content.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
        <h2 style="font-size: 1.3rem; font-weight: 800; color: var(--secondary);">${o.order_no}</h2>
        <span class="chip chip-${o.status}">${o.status}</span>
      </div>
      
      <p style="color: var(--text-muted); font-size: 0.9rem; margin-bottom: 20px;">
        Scheduled pickup: <strong>${formatDate(o.pickup_date)}</strong> (${o.pickup_time_window})
      </p>

      ${timelineHtml}

      <h4 style="font-size: 0.95rem; font-weight: 700; margin-top: 24px; margin-bottom: 8px;">Garments (${o.item_count})</h4>
      <ul style="list-style: none; margin-bottom: 16px;">
        ${itemsHtml}
      </ul>
      <div style="display: flex; justify-content: space-between; font-weight: 800; font-size: 1.05rem; padding-top: 8px;">
        <span>Total</span>
        <span style="color: var(--primary);">${formatMoney(o.total_amount)}</span>
      </div>

      ${o.special_instructions ? `
        <div style="margin-top: 16px; padding: 12px; background: #fffbeb; border-radius: var(--radius-sm); font-size: 0.85rem; color: #92400e;">
          <strong>Special Instructions:</strong> ${o.special_instructions}
        </div>
      ` : ''}
    `;
  } catch (err) {
    content.innerHTML = `<p class="alert alert-error">Failed to load order: ${err.message}</p>`;
  }
}

function closeModal() {
  const modal = document.getElementById("order-modal");
  modal.classList.remove("open");
}
