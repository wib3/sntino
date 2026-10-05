/**
 * Sntino Cleaners — Interactive Booking Form Logic
 */

let availableServices = [];
let garmentRows = [];
let rowCounter = 0;

document.addEventListener("DOMContentLoaded", async () => {
  // 1. Guard: User must be signed in to book
  const token = getAuthToken();
  if (!token) {
    window.location.href = "/login.html?next=book.html";
    return;
  }

  // 2. Load Services from Go REST API
  await loadServices();

  // 3. Prefill profile if available
  await prefillUserProfile();

  // 4. Set minimum date to tomorrow
  const pickupDateInput = document.getElementById("pickup_date");
  if (pickupDateInput) {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    pickupDateInput.min = tomorrow.toISOString().split("T")[0];
  }

  // 5. Add initial row
  addGarmentRow();

  // 6. Hook submit listener
  const form = document.getElementById("booking-form");
  if (form) {
    form.addEventListener("submit", handleBookingSubmit);
  }
});

async function loadServices() {
  try {
    availableServices = await apiRequest("/services");
  } catch (err) {
    console.error("Could not load services:", err);
    showAlert("Could not load current service prices. Please try reloading.", "error");
  }
}

async function prefillUserProfile() {
  try {
    const me = await apiRequest("/auth/me");
    if (me.customer) {
      document.getElementById("full_name").value = me.customer.full_name || "";
      document.getElementById("phone").value = me.customer.phone || "";
      document.getElementById("email").value = me.customer.email || me.user.email || "";
      document.getElementById("address").value = me.customer.address || "";
    } else if (me.user) {
      document.getElementById("email").value = me.user.email || "";
    }
  } catch (err) {
    console.warn("Could not prefill user:", err);
  }
}

function addGarmentRow() {
  rowCounter++;
  const id = `garment-row-${rowCounter}`;

  let optionsHtml = availableServices.map(s => `
    <option value="${s.id}">${s.name} (${formatMoney(s.base_price)} / ${s.unit})</option>
  `).join("");

  const container = document.getElementById("garment-rows-container");
  const rowDiv = document.createElement("div");
  rowDiv.id = id;
  rowDiv.className = "garment-row";

  rowDiv.innerHTML = `
    <div>
      <input type="text" class="form-input garment-label" placeholder="e.g. Navy Wool Suit, White Oxford" required />
    </div>
    <div>
      <select class="form-select garment-service" onchange="calculateEstimate()">
        ${optionsHtml}
      </select>
    </div>
    <div>
      <input type="number" class="form-input garment-qty" min="1" max="99" value="1" oninput="calculateEstimate()" required />
    </div>
    <div>
      <button type="button" class="btn-icon" onclick="removeGarmentRow('${id}')" title="Remove item">
        ✕
      </button>
    </div>
  `;

  container.appendChild(rowDiv);
  calculateEstimate();
}

function removeGarmentRow(rowId) {
  const container = document.getElementById("garment-rows-container");
  if (container.children.length <= 1) {
    alert("You must include at least one garment.");
    return;
  }
  const el = document.getElementById(rowId);
  if (el) el.remove();
  calculateEstimate();
}

function calculateEstimate() {
  const container = document.getElementById("garment-rows-container");
  const rows = container.querySelectorAll(".garment-row");
  let total = 0;
  let count = 0;

  rows.forEach(row => {
    const serviceSelect = row.querySelector(".garment-service");
    const qtyInput = row.querySelector(".garment-qty");

    const serviceId = serviceSelect.value;
    const qty = parseInt(qtyInput.value) || 0;

    const service = availableServices.find(s => s.id === serviceId);
    if (service && qty > 0) {
      total += service.base_price * qty;
      count += qty;
    }
  });

  const estimateEl = document.getElementById("estimated-total");
  const countEl = document.getElementById("item-count");
  if (estimateEl) estimateEl.textContent = formatMoney(total);
  if (countEl) countEl.textContent = `${count} ${count === 1 ? "item" : "items"}`;
}

async function handleBookingSubmit(e) {
  e.preventDefault();

  const submitBtn = document.getElementById("submit-btn");
  submitBtn.disabled = true;
  submitBtn.textContent = "Placing order...";

  // Gather items
  const container = document.getElementById("garment-rows-container");
  const rows = container.querySelectorAll(".garment-row");
  const items = [];

  rows.forEach(row => {
    const label = row.querySelector(".garment-label").value.trim();
    const serviceId = row.querySelector(".garment-service").value;
    const qty = parseInt(row.querySelector(".garment-qty").value) || 1;

    if (label && serviceId) {
      items.push({
        garment_label: label,
        service_id: serviceId,
        quantity: qty,
      });
    }
  });

  if (items.length === 0) {
    showAlert("Please add at least one garment.", "error");
    submitBtn.disabled = false;
    submitBtn.textContent = "Confirm Pickup Order";
    return;
  }

  const payload = {
    full_name: document.getElementById("full_name").value.trim(),
    phone: document.getElementById("phone").value.trim(),
    email: document.getElementById("email").value.trim() || null,
    address: document.getElementById("address").value.trim() || null,
    pickup_date: document.getElementById("pickup_date").value,
    pickup_time_window: document.getElementById("pickup_time_window").value,
    special_instructions: document.getElementById("special_instructions").value.trim() || null,
    items,
  };

  try {
    const res = await apiRequest("/orders", {
      method: "POST",
      body: JSON.stringify(payload),
    });

    // Show success view
    document.getElementById("booking-card").style.display = "none";
    const successCard = document.getElementById("booking-success-card");
    document.getElementById("confirmed-order-no").textContent = res.order_no;
    successCard.style.display = "block";
  } catch (err) {
    showAlert(err.message, "error");
    submitBtn.disabled = false;
    submitBtn.textContent = "Confirm Pickup Order";
  }
}

function showAlert(message, type) {
  const alertEl = document.getElementById("alert-box");
  if (!alertEl) return;
  alertEl.className = `alert alert-${type}`;
  alertEl.textContent = message;
  alertEl.style.display = "block";
}
