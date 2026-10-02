# Sntino Cleaners — Core Go Backend Service

The high-performance core backend for Sntino Cleaners, written in Go.

---

## 1. Responsibilities

- **PostgreSQL Database Transactions:** Atomic order and item creation using `database/sql` transactions (`tx.BeginTx`), ensuring zero orphaned orders.
- **Authentication & Security:** User registration, bcrypt password hashing, JWT generation, and HTTP-only session cookies with role authorization (`customer` vs `admin`).
- **REST API:** High-speed endpoints using the lightweight, idiomatic `go-chi/chi` router.
- **Asynchronous Worker Triggers:** Dispatches event notifications to the Python FastAPI worker upon order status changes.

---

## 2. Directory Structure

```
services/core-go/
├── cmd/
│   ├── server/          # Main application entry point (HTTP server)
│   │   └── main.go
│   └── create-admin/    # Staff CLI tool to provision admin users
│       └── main.go
├── internal/
│   ├── auth/            # JWT, bcrypt hashing, and role middleware
│   │   └── auth.go
│   ├── config/          # Environment configuration loader
│   │   └── config.go
│   ├── database/        # PostgreSQL connection pool using pgx driver
│   │   └── db.go
│   ├── handlers/        # Route handlers (Auth, Orders, Services, Admin)
│   │   ├── admin_handler.go
│   │   ├── auth_handler.go
│   │   ├── order_handler.go
│   │   └── service_handler.go
│   └── models/          # Data models and API request/response structs
│       └── models.go
├── Dockerfile           # Multi-stage production container build
├── go.mod
└── go.sum
```

---

## 3. API Endpoints

### Public Routes
- `GET /api/v1/health` — Health check
- `POST /api/v1/auth/signup` — Register customer account
- `POST /api/v1/auth/login` — Sign in (returns JWT + sets cookie)
- `POST /api/v1/auth/logout` — Clear session
- `GET /api/v1/services` — List active services and base prices

### Customer Routes (Requires Bearer Token or Cookie)
- `GET /api/v1/auth/me` — Current user profile
- `POST /api/v1/orders` — Atomic booking creation
- `GET /api/v1/customer/orders` — List orders for signed-in customer
- `GET /api/v1/customer/orders/{id}` — Order details and status timeline

### Staff Admin Routes (Requires Role: `admin`)
- `GET /api/v1/admin/dashboard` — Order search, status filter, pagination & stats
- `GET /api/v1/admin/orders/{id}` — Detailed order view
- `POST /api/v1/admin/orders/{id}/status` — Advance or cancel order status
- `GET /api/v1/admin/services` — Full service catalog
- `POST /api/v1/admin/services` — Create service
- `PUT /api/v1/admin/services/{id}` — Update service
- `DELETE /api/v1/admin/services/{id}` — Delete or deactivate service

---

## 4. Running Locally

### Prerequisites
- Go 1.22+
- A running PostgreSQL database (e.g. via `docker-compose up postgres`)

### Environment Variables
| Variable | Description | Default |
|---|---|---|
| `PORT` | HTTP server port | `8080` |
| `DATABASE_URL` | PostgreSQL connection string | `postgres://sntino:sntinopassword@localhost:5432/sntinodb?sslmode=disable` |
| `JWT_SECRET` | Secret key for JWT signing | `sntino-development-secret-key-change-in-production` |
| `WORKER_URL` | URL to Python worker service | `http://localhost:8000` |
| `CORS_ALLOWED_ORIGINS` | Permitted origins | `http://localhost:3000,http://127.0.0.1:3000` |

### Running the Server
```bash
go run ./cmd/server
```

### Creating an Admin User
```bash
go run ./cmd/create-admin "admin@sntinocleaners.com" "a-strong-password"
```
