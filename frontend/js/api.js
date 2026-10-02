/**
 * Sntino Cleaners — API Client
 * Centralized fetch client for talking to the Go core REST API.
 */

// If running in development with default ports:
const API_BASE = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
  ? "http://localhost:8080/api/v1"
  : "/api/v1";

function getAuthToken() {
  return localStorage.getItem("sntino_token");
}

function setAuthToken(token) {
  localStorage.setItem("sntino_token", token);
}

function clearAuthToken() {
  localStorage.removeItem("sntino_token");
  localStorage.removeItem("sntino_user");
}

function getStoredUser() {
  const raw = localStorage.getItem("sntino_user");
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function setStoredUser(user) {
  localStorage.setItem("sntino_user", JSON.stringify(user));
}

/**
 * Standard fetch wrapper that automatically:
 * 1. Attaches the Bearer token if logged in.
 * 2. Sets Content-Type: application/json.
 * 3. Parses JSON responses and throws structured error messages.
 */
async function apiRequest(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  const headers = {
    "Content-Type": "application/json",
    ...options.headers,
  };

  const token = getAuthToken();
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const config = {
    ...options,
    headers,
  };

  try {
    const res = await fetch(url, config);
    const contentType = res.headers.get("content-type") || "";
    let data = null;

    if (contentType.includes("application/json")) {
      data = await res.json();
    } else {
      data = await res.text();
    }

    if (!res.ok) {
      const errorMsg = data && data.error ? data.error : `HTTP error: ${res.status}`;
      throw new Error(errorMsg);
    }

    return data;
  } catch (err) {
    console.error(`[API Error] ${options.method || 'GET'} ${endpoint}:`, err);
    throw err;
  }
}

function formatMoney(amount) {
  const num = typeof amount === "number" ? amount : parseFloat(amount) || 0;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(num);
}

function formatDate(dateStr) {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
