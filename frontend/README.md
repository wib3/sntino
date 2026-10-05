# Sntino Cleaners — Frontend Architecture & Guide

This frontend is designed to be **transparent, educational, and modular**. There are no complex JavaScript frameworks, bundler configs, or hidden abstractions—just clean, semantic **HTML5**, standard modern **CSS**, and readable **vanilla JavaScript**.

---

## 1. Directory Structure

```
frontend/
├── index.html        # Home & Landing page (features, how it works)
├── services.html     # Live services and pricing table
├── book.html         # Interactive pickup booking form with live estimation
├── account.html      # Customer dashboard with real-time order timeline
├── login.html        # Sign-in & account registration
├── admin.html        # Staff admin dashboard (search, metrics, order management)
├── css/
│   ├── style.css     # Base design system: color variables, layout, buttons, forms
│   └── components.css# Specific components: hero, garment rows, timeline, stat cards
└── js/
    ├── api.js        # Central fetch client, JWT handling, currency & date formatters
    ├── auth.js       # Navigation bar state (switches links based on login state)
    ├── book.js       # Dynamic garment calculator & order submission
    ├── account.js    # Fetches user orders & renders status timeline
    └── admin.js      # Search, pagination, status progression, and metric stats
```

---

## 2. How the Pieces Fit Together

### A. HTML Structure
Every page uses semantic HTML:
- `<header class="navbar">`: Sticky top navigation bar.
- `<section class="hero">`: Welcoming title and clear calls-to-action.
- `<div class="card">`: Clean white card surfaces with subtle borders and shadows.
- `<form>`: Native accessible forms with `<label>` and `<input>` elements.

### B. CSS Variables (`css/style.css`)
All colors, font families, and radii are defined at the top of `css/style.css` using native CSS variables:
```css
:root {
  --primary: #1d4ed8;       /* Sntino Royal Blue */
  --bg-page: #f8fafc;       /* Light neutral page background */
  --radius-md: 10px;        /* Corner roundness */
}
```
If you ever want to change the primary brand color across the entire site, you only need to change `--primary` in one place!

### C. The API Client (`js/api.js`)
Instead of complex state management, standard JavaScript `fetch()` calls the Go REST API:
```javascript
const res = await apiRequest("/services");
```
`apiRequest()` automatically:
1. Attaches your session token (`Authorization: Bearer <token>`).
2. Sends and receives standard JSON.
3. Automatically catches error messages returned by the Go backend and displays them nicely in user alert boxes.

### D. Live Pricing Calculation (`js/book.js`)
When you select a service or change garment quantity in `book.html`, the `calculateEstimate()` function instantly calculates:
$$\text{Total} = \sum (\text{Service Price} \times \text{Quantity})$$
and updates the total on screen before you even submit the form.

---

## 3. Running Locally

You can serve this frontend using any web server:
- With Docker Compose: Runs automatically at `http://localhost:3000`.
- With Python built-in server:
  ```bash
  cd frontend
  python3 -m http.server 3000
  ```
- Or simply open the `.html` files in any modern web browser!
