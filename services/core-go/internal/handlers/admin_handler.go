package handlers

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
	"strings"

	"github.com/go-chi/chi/v5"
	"sntino/core-go/internal/auth"
	"sntino/core-go/internal/config"
	"sntino/core-go/internal/models"
)

type AdminHandler struct {
	DB     *sql.DB
	Config *config.Config
}

func NewAdminHandler(db *sql.DB, cfg *config.Config) *AdminHandler {
	return &AdminHandler{DB: db, Config: cfg}
}

func (h *AdminHandler) GetDashboard(w http.ResponseWriter, r *http.Request) {
	q := strings.TrimSpace(r.URL.Query().Get("q"))
	statusFilter := strings.TrimSpace(r.URL.Query().Get("status"))
	page, _ := strconv.Atoi(r.URL.Query().Get("page"))
	if page < 1 {
		page = 1
	}
	perPage, _ := strconv.Atoi(r.URL.Query().Get("per_page"))
	if perPage < 1 || perPage > 100 {
		perPage = 25
	}
	offset := (page - 1) * perPage

	// 1. Calculate overall metrics / stats
	statsQuery := `
		SELECT
			COUNT(*) FILTER (WHERE status = 'received'),
			COUNT(*) FILTER (WHERE status = 'cleaning'),
			COUNT(*) FILTER (WHERE status = 'ready'),
			COUNT(*) FILTER (WHERE status = 'delivered'),
			COUNT(*) FILTER (WHERE status = 'cancelled'),
			COUNT(*) FILTER (WHERE created_at::date = CURRENT_DATE),
			COUNT(*)
		FROM orders
	`
	var stats models.AdminDashboardStats
	_ = h.DB.QueryRowContext(r.Context(), statsQuery).Scan(
		&stats.Received, &stats.Cleaning, &stats.Ready,
		&stats.Delivered, &stats.Cancelled, &stats.NewToday, &stats.Total,
	)

	// 2. Build filtered and searched query
	whereClauses := []string{"1=1"}
	args := []interface{}{}
	argIdx := 1

	if statusFilter != "" && statusFilter != "all" {
		whereClauses = append(whereClauses, fmt.Sprintf("o.status = $%d", argIdx))
		args = append(args, statusFilter)
		argIdx++
	}

	if q != "" {
		digitsOnly := normalizePhone(q)
		if len(digitsOnly) >= 3 {
			whereClauses = append(whereClauses, fmt.Sprintf("(o.order_no ILIKE $%d OR c.full_name ILIKE $%d OR c.phone LIKE $%d)", argIdx, argIdx, argIdx+1))
			args = append(args, "%"+q+"%", "%"+digitsOnly+"%")
			argIdx += 2
		} else {
			whereClauses = append(whereClauses, fmt.Sprintf("(o.order_no ILIKE $%d OR c.full_name ILIKE $%d)", argIdx, argIdx))
			args = append(args, "%"+q+"%")
			argIdx++
		}
	}

	whereSQL := strings.Join(whereClauses, " AND ")

	// Count total matching
	countSQL := fmt.Sprintf(`
		SELECT COUNT(*)
		FROM orders o
		JOIN customers c ON c.id = o.customer_id
		WHERE %s
	`, whereSQL)

	var totalMatching int
	if err := h.DB.QueryRowContext(r.Context(), countSQL, args...).Scan(&totalMatching); err != nil {
		http.Error(w, `{"error":"Failed to count matching orders"}`, http.StatusInternalServerError)
		return
	}

	// Fetch page rows
	dataSQL := fmt.Sprintf(`
		SELECT 
			o.id, o.order_no, o.status, to_char(o.pickup_date, 'YYYY-MM-DD'), 
			o.pickup_time_window, o.special_instructions, o.created_at, o.updated_at,
			c.id, c.full_name, c.phone, c.email, c.address,
			COALESCE(SUM(oi.quantity), 0) as item_count,
			COALESCE(SUM(oi.quantity * oi.unit_price), 0) as total_amount
		FROM orders o
		JOIN customers c ON c.id = o.customer_id
		LEFT JOIN order_items oi ON oi.order_id = o.id
		WHERE %s
		GROUP BY o.id, c.id
		ORDER BY o.created_at DESC
		LIMIT $%d OFFSET $%d
	`, whereSQL, argIdx, argIdx+1)

	args = append(args, perPage, offset)

	rows, err := h.DB.QueryContext(r.Context(), dataSQL, args...)
	if err != nil {
		http.Error(w, `{"error":"Failed to query admin orders"}`, http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	var orders []models.Order
	for rows.Next() {
		var o models.Order
		var c models.Customer
		if err := rows.Scan(
			&o.ID, &o.OrderNo, &o.Status, &o.PickupDate,
			&o.PickupTimeWindow, &o.SpecialInstructions, &o.CreatedAt, &o.UpdatedAt,
			&c.ID, &c.FullName, &c.Phone, &c.Email, &c.Address,
			&o.ItemCount, &o.TotalAmount,
		); err != nil {
			http.Error(w, `{"error":"Failed to scan admin order"}`, http.StatusInternalServerError)
			return
		}
		o.Customer = &c
		orders = append(orders, o)
	}

	totalPages := 1
	if totalMatching > 0 {
		totalPages = (totalMatching + perPage - 1) / perPage
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(models.AdminDashboardResponse{
		Orders:     orders,
		Stats:      stats,
		Page:       page,
		PerPage:    perPage,
		TotalPages: totalPages,
		TotalCount: totalMatching,
	})
}

func (h *AdminHandler) GetOrderDetail(w http.ResponseWriter, r *http.Request) {
	orderID := chi.URLParam(r, "id")
	if orderID == "" {
		http.Error(w, `{"error":"Missing order ID"}`, http.StatusBadRequest)
		return
	}

	var order models.Order
	var cust models.Customer
	err := h.DB.QueryRowContext(r.Context(), `
		SELECT 
			o.id, o.order_no, o.status, to_char(o.pickup_date, 'YYYY-MM-DD'), 
			o.pickup_time_window, o.special_instructions, o.created_at, o.updated_at,
			c.id, c.full_name, c.phone, c.email, c.address
		FROM orders o
		JOIN customers c ON c.id = o.customer_id
		WHERE o.id = $1
	`, orderID).Scan(
		&order.ID, &order.OrderNo, &order.Status, &order.PickupDate,
		&order.PickupTimeWindow, &order.SpecialInstructions, &order.CreatedAt, &order.UpdatedAt,
		&cust.ID, &cust.FullName, &cust.Phone, &cust.Email, &cust.Address,
	)
	if err != nil {
		http.Error(w, `{"error":"Order not found"}`, http.StatusNotFound)
		return
	}
	order.Customer = &cust

	// Items
	itemRows, err := h.DB.QueryContext(r.Context(), `
		SELECT oi.id, oi.service_id, s.name, oi.garment_label, oi.quantity, oi.unit_price
		FROM order_items oi
		LEFT JOIN services s ON s.id = oi.service_id
		WHERE oi.order_id = $1
		ORDER BY oi.created_at ASC
	`, orderID)
	if err == nil {
		defer itemRows.Close()
		for itemRows.Next() {
			var it models.OrderItem
			var sName sql.NullString
			if err := itemRows.Scan(&it.ID, &it.ServiceID, &sName, &it.GarmentLabel, &it.Quantity, &it.UnitPrice); err == nil {
				if sName.Valid {
					it.ServiceName = &sName.String
				}
				order.Items = append(order.Items, it)
				order.ItemCount += it.Quantity
				order.TotalAmount += float64(it.Quantity) * it.UnitPrice
			}
		}
	}

	// Status History
	histRows, err := h.DB.QueryContext(r.Context(), `
		SELECT id, order_id, status, note, created_at
		FROM order_status_history
		WHERE order_id = $1
		ORDER BY created_at ASC
	`, orderID)
	if err == nil {
		defer histRows.Close()
		for histRows.Next() {
			var h models.OrderStatusHistory
			if err := histRows.Scan(&h.ID, &h.OrderID, &h.Status, &h.Note, &h.CreatedAt); err == nil {
				order.History = append(order.History, h)
			}
		}
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(order)
}

func (h *AdminHandler) UpdateOrderStatus(w http.ResponseWriter, r *http.Request) {
	claims := auth.GetUserFromContext(r.Context())
	orderID := chi.URLParam(r, "id")
	if orderID == "" {
		http.Error(w, `{"error":"Missing order ID"}`, http.StatusBadRequest)
		return
	}

	var req models.UpdateStatusRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, `{"error":"Invalid request payload"}`, http.StatusBadRequest)
		return
	}

	target := strings.ToLower(strings.TrimSpace(req.Status))
	validStatuses := map[string]bool{
		"received":  true,
		"cleaning":  true,
		"ready":     true,
		"delivered": true,
		"cancelled": true,
	}
	if !validStatuses[target] {
		http.Error(w, `{"error":"Invalid status value"}`, http.StatusBadRequest)
		return
	}

	// Fetch current status and customer info for notification
	var currentStatus, orderNo, customerName, pickupDate string
	var customerEmail sql.NullString
	err := h.DB.QueryRowContext(r.Context(), `
		SELECT o.status, o.order_no, to_char(o.pickup_date, 'YYYY-MM-DD'), c.full_name, c.email
		FROM orders o
		JOIN customers c ON c.id = o.customer_id
		WHERE o.id = $1
	`, orderID).Scan(&currentStatus, &orderNo, &pickupDate, &customerName, &customerEmail)
	if err != nil {
		http.Error(w, `{"error":"Order not found"}`, http.StatusNotFound)
		return
	}

	// Update order
	_, err = h.DB.ExecContext(r.Context(),
		"UPDATE orders SET status = $1, updated_at = now() WHERE id = $2",
		target, orderID,
	)
	if err != nil {
		http.Error(w, `{"error":"Failed to update order status"}`, http.StatusInternalServerError)
		return
	}

	// Log status history
	_, _ = h.DB.ExecContext(r.Context(),
		"INSERT INTO order_status_history (order_id, status, note, changed_by) VALUES ($1, $2, $3, $4)",
		orderID, target, req.Note, claims.UserID,
	)

	// Async dispatch to Python worker
	go func() {
		email := ""
		if customerEmail.Valid {
			email = customerEmail.String
		}
		notifyWorker(h.Config.WorkerURL, map[string]interface{}{
			"order_no":       orderNo,
			"status":         target,
			"customer_name":  customerName,
			"customer_email": email,
			"pickup_date":    pickupDate,
		})
	}()

	w.Header().Set("Content-Type", "application/json")
	w.Write([]byte(`{"message":"Order status updated successfully"}`))
}
