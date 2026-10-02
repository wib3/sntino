package handlers

import (
	"bytes"
	"database/sql"
	"encoding/json"
	"log"
	"net/http"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"sntino/core-go/internal/auth"
	"sntino/core-go/internal/config"
	"sntino/core-go/internal/models"
)

type OrderHandler struct {
	DB     *sql.DB
	Config *config.Config
}

func NewOrderHandler(db *sql.DB, cfg *config.Config) *OrderHandler {
	return &OrderHandler{DB: db, Config: cfg}
}

func (h *OrderHandler) CreateOrder(w http.ResponseWriter, r *http.Request) {
	claims := auth.GetUserFromContext(r.Context())
	if claims == nil {
		http.Error(w, `{"error":"Please sign in to book a pickup"}`, http.StatusUnauthorized)
		return
	}

	var req models.BookingRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, `{"error":"Invalid request payload"}`, http.StatusBadRequest)
		return
	}

	fullName := strings.TrimSpace(req.FullName)
	phone := normalizePhone(req.Phone)
	pickupDate := strings.TrimSpace(req.PickupDate)
	pickupWindow := strings.TrimSpace(req.PickupTimeWindow)

	if len(fullName) < 2 {
		http.Error(w, `{"error":"Please enter your name"}`, http.StatusBadRequest)
		return
	}
	if len(phone) < 7 {
		http.Error(w, `{"error":"Please enter a valid phone number"}`, http.StatusBadRequest)
		return
	}
	if pickupDate == "" || pickupWindow == "" {
		http.Error(w, `{"error":"Please choose a pickup date and time window"}`, http.StatusBadRequest)
		return
	}
	if len(req.Items) == 0 {
		http.Error(w, `{"error":"Please add at least one garment"}`, http.StatusBadRequest)
		return
	}

	// Begin atomic database transaction
	tx, err := h.DB.BeginTx(r.Context(), nil)
	if err != nil {
		http.Error(w, `{"error":"Database transaction failed"}`, http.StatusInternalServerError)
		return
	}
	defer tx.Rollback()

	// 1. Resolve customer row for this user
	var customerID string
	var existingCustomer models.Customer
	err = tx.QueryRowContext(r.Context(),
		"SELECT id, full_name, phone, email, address FROM customers WHERE user_id = $1",
		claims.UserID,
	).Scan(&existingCustomer.ID, &existingCustomer.FullName, &existingCustomer.Phone, &existingCustomer.Email, &existingCustomer.Address)

	if err == nil {
		customerID = existingCustomer.ID
		// Update customer profile with latest details
		_, _ = tx.ExecContext(r.Context(),
			"UPDATE customers SET full_name = $1, phone = $2, email = $3, address = $4, updated_at = now() WHERE id = $5",
			fullName, phone, req.Email, req.Address, customerID,
		)
	} else {
		// Insert new customer bound to this user
		err = tx.QueryRowContext(r.Context(),
			"INSERT INTO customers (user_id, full_name, phone, email, address) VALUES ($1, $2, $3, $4, $5) RETURNING id",
			claims.UserID, fullName, phone, req.Email, req.Address,
		).Scan(&customerID)
		if err != nil {
			http.Error(w, `{"error":"Failed to save customer profile"}`, http.StatusInternalServerError)
			return
		}
	}

	// 2. Fetch prices for services to guarantee truthful price snapshot
	servicePrices := make(map[string]float64)
	rows, err := tx.QueryContext(r.Context(), "SELECT id, base_price FROM services WHERE is_active = true")
	if err != nil {
		http.Error(w, `{"error":"Failed to verify service prices"}`, http.StatusInternalServerError)
		return
	}
	defer rows.Close()
	for rows.Next() {
		var sID string
		var price float64
		if err := rows.Scan(&sID, &price); err == nil {
			servicePrices[sID] = price
		}
	}

	// Validate items
	for _, it := range req.Items {
		if _, ok := servicePrices[it.ServiceID]; !ok {
			http.Error(w, `{"error":"One or more selected services are inactive or invalid"}`, http.StatusBadRequest)
			return
		}
		if it.Quantity <= 0 || it.Quantity > 99 {
			http.Error(w, `{"error":"Item quantities must be between 1 and 99"}`, http.StatusBadRequest)
			return
		}
		if strings.TrimSpace(it.GarmentLabel) == "" {
			http.Error(w, `{"error":"Garment description cannot be empty"}`, http.StatusBadRequest)
			return
		}
	}

	// 3. Insert order
	var orderID, orderNo string
	err = tx.QueryRowContext(r.Context(),
		"INSERT INTO orders (customer_id, pickup_date, pickup_time_window, special_instructions) VALUES ($1, $2, $3, $4) RETURNING id, order_no",
		customerID, pickupDate, pickupWindow, req.SpecialInstructions,
	).Scan(&orderID, &orderNo)
	if err != nil {
		http.Error(w, `{"error":"Failed to place order"}`, http.StatusInternalServerError)
		return
	}

	// 4. Insert order items
	for _, it := range req.Items {
		unitPrice := servicePrices[it.ServiceID]
		_, err = tx.ExecContext(r.Context(),
			"INSERT INTO order_items (order_id, service_id, garment_label, quantity, unit_price) VALUES ($1, $2, $3, $4, $5)",
			orderID, it.ServiceID, strings.TrimSpace(it.GarmentLabel), it.Quantity, unitPrice,
		)
		if err != nil {
			http.Error(w, `{"error":"Failed to save order items"}`, http.StatusInternalServerError)
			return
		}
	}

	// 5. Insert initial status history
	_, err = tx.ExecContext(r.Context(),
		"INSERT INTO order_status_history (order_id, status, note, changed_by) VALUES ($1, 'received', 'Order placed online', $2)",
		orderID, claims.UserID,
	)
	if err != nil {
		http.Error(w, `{"error":"Failed to record initial status"}`, http.StatusInternalServerError)
		return
	}

	// Commit atomic transaction
	if err := tx.Commit(); err != nil {
		http.Error(w, `{"error":"Failed to finalize order"}`, http.StatusInternalServerError)
		return
	}

	// 6. Asynchronously trigger Python notification worker
	go func() {
		customerEmail := claims.Email
		if req.Email != nil && *req.Email != "" {
			customerEmail = *req.Email
		}
		notifyWorker(h.Config.WorkerURL, map[string]interface{}{
			"order_no":       orderNo,
			"status":         "received",
			"customer_name":  fullName,
			"customer_email": customerEmail,
			"pickup_date":    pickupDate,
		})
	}()

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(models.BookingResponse{
		OrderNo: orderNo,
		OrderID: orderID,
		Message: "Order booked successfully",
	})
}

func (h *OrderHandler) ListCustomerOrders(w http.ResponseWriter, r *http.Request) {
	claims := auth.GetUserFromContext(r.Context())
	if claims == nil {
		http.Error(w, `{"error":"Not authenticated"}`, http.StatusUnauthorized)
		return
	}

	var customerID string
	err := h.DB.QueryRowContext(r.Context(), "SELECT id FROM customers WHERE user_id = $1", claims.UserID).Scan(&customerID)
	if err != nil {
		// No orders yet if customer row doesn't exist
		w.Header().Set("Content-Type", "application/json")
		w.Write([]byte(`[]`))
		return
	}

	rows, err := h.DB.QueryContext(r.Context(), `
		SELECT 
			o.id, o.order_no, o.status, to_char(o.pickup_date, 'YYYY-MM-DD'), 
			o.pickup_time_window, o.created_at, o.updated_at,
			COALESCE(SUM(oi.quantity), 0) as item_count,
			COALESCE(SUM(oi.quantity * oi.unit_price), 0) as total_amount
		FROM orders o
		LEFT JOIN order_items oi ON oi.order_id = o.id
		WHERE o.customer_id = $1
		GROUP BY o.id
		ORDER BY o.created_at DESC
		LIMIT 100
	`, customerID)
	if err != nil {
		http.Error(w, `{"error":"Failed to query orders"}`, http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	var orders []models.Order
	for rows.Next() {
		var o models.Order
		if err := rows.Scan(
			&o.ID, &o.OrderNo, &o.Status, &o.PickupDate,
			&o.PickupTimeWindow, &o.CreatedAt, &o.UpdatedAt,
			&o.ItemCount, &o.TotalAmount,
		); err != nil {
			http.Error(w, `{"error":"Failed to scan order"}`, http.StatusInternalServerError)
			return
		}
		orders = append(orders, o)
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(orders)
}

func (h *OrderHandler) GetCustomerOrderDetail(w http.ResponseWriter, r *http.Request) {
	claims := auth.GetUserFromContext(r.Context())
	if claims == nil {
		http.Error(w, `{"error":"Not authenticated"}`, http.StatusUnauthorized)
		return
	}

	orderID := chi.URLParam(r, "id")
	if orderID == "" {
		http.Error(w, `{"error":"Missing order ID"}`, http.StatusBadRequest)
		return
	}

	var customerID string
	err := h.DB.QueryRowContext(r.Context(), "SELECT id FROM customers WHERE user_id = $1", claims.UserID).Scan(&customerID)
	if err != nil {
		http.Error(w, `{"error":"Customer profile not found"}`, http.StatusNotFound)
		return
	}

	var order models.Order
	var cust models.Customer
	err = h.DB.QueryRowContext(r.Context(), `
		SELECT 
			o.id, o.order_no, o.status, to_char(o.pickup_date, 'YYYY-MM-DD'), 
			o.pickup_time_window, o.special_instructions, o.created_at, o.updated_at,
			c.id, c.full_name, c.phone, c.email, c.address
		FROM orders o
		JOIN customers c ON c.id = o.customer_id
		WHERE o.id = $1 AND o.customer_id = $2
	`, orderID, customerID).Scan(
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

func notifyWorker(workerURL string, payload map[string]interface{}) {
	if workerURL == "" {
		return
	}
	endpoint := strings.TrimRight(workerURL, "/") + "/notify/order-status"
	data, err := json.Marshal(payload)
	if err != nil {
		return
	}

	client := &http.Client{Timeout: 5 * time.Second}
	resp, err := client.Post(endpoint, "application/json", bytes.NewBuffer(data))
	if err != nil {
		log.Printf("[worker notify] warning: could not reach worker at %s: %v", endpoint, err)
		return
	}
	defer resp.Body.Close()
}
