/**
 * Sntino Cleaners — Authentication & Navigation Header Manager
 */

document.addEventListener("DOMContentLoaded", () => {
  initNavbarAuth();
});

async function initNavbarAuth() {
  const navActions = document.getElementById("nav-actions");
  if (!navActions) return;

  const token = getAuthToken();
  const user = getStoredUser();

  if (token && user) {
    let linksHtml = "";
    if (user.role === "admin") {
      linksHtml += `<a href="/admin.html" class="nav-link font-bold text-primary">Staff Portal</a>`;
    } else {
      linksHtml += `<a href="/account.html" class="nav-link">My Orders</a>`;
    }
    linksHtml += `
      <a href="/book.html" class="btn btn-primary btn-sm">Book Pickup</a>
      <button onclick="handleLogout()" class="btn btn-secondary btn-sm">Sign Out</button>
    `;
    navActions.innerHTML = linksHtml;
  } else {
    navActions.innerHTML = `
      <a href="/login.html" class="nav-link">Sign In</a>
      <a href="/book.html" class="btn btn-primary btn-sm">Book Pickup</a>
    `;
  }
}

async function handleLogout() {
  try {
    await apiRequest("/auth/logout", { method: "POST" });
  } catch (err) {
    // Ignore network error on logout
  } finally {
    clearAuthToken();
    window.location.href = "/login.html";
  }
}
