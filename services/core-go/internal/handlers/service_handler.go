package handlers

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"strings"

	"github.com/go-chi/chi/v5"
	"sntino/core-go/internal/models"
)

type ServiceHandler struct {
	DB *sql.DB
}

func NewServiceHandler(db *sql.DB) *ServiceHandler {
	return &ServiceHandler{DB: db}
}

func (h *ServiceHandler) ListPublicServices(w http.ResponseWriter, r *http.Request) {
	rows, err := h.DB.QueryContext(r.Context(),
		"SELECT id, name, description, base_price, unit, is_active, created_at, updated_at FROM services WHERE is_active = true ORDER BY base_price ASC",
	)
	if err != nil {
		http.Error(w, `{"error":"Failed to query services"}`, http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	var services []models.Service
	for rows.Next() {
		var s models.Service
		if err := rows.Scan(&s.ID, &s.Name, &s.Description, &s.BasePrice, &s.Unit, &s.IsActive, &s.CreatedAt, &s.UpdatedAt); err != nil {
			http.Error(w, `{"error":"Failed to scan service"}`, http.StatusInternalServerError)
			return
		}
		services = append(services, s)
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(services)
}

func (h *ServiceHandler) AdminListServices(w http.ResponseWriter, r *http.Request) {
	rows, err := h.DB.QueryContext(r.Context(),
		"SELECT id, name, description, base_price, unit, is_active, created_at, updated_at FROM services ORDER BY is_active DESC, name ASC",
	)
	if err != nil {
		http.Error(w, `{"error":"Failed to query services"}`, http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	var services []models.Service
	for rows.Next() {
		var s models.Service
		if err := rows.Scan(&s.ID, &s.Name, &s.Description, &s.BasePrice, &s.Unit, &s.IsActive, &s.CreatedAt, &s.UpdatedAt); err != nil {
			http.Error(w, `{"error":"Failed to scan service"}`, http.StatusInternalServerError)
			return
		}
		services = append(services, s)
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(services)
}

func (h *ServiceHandler) CreateService(w http.ResponseWriter, r *http.Request) {
	var input models.ServiceFormInput
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		http.Error(w, `{"error":"Invalid request payload"}`, http.StatusBadRequest)
		return
	}

	name := strings.TrimSpace(input.Name)
	if len(name) < 2 {
		http.Error(w, `{"error":"Service name is required"}`, http.StatusBadRequest)
		return
	}
	if input.BasePrice < 0 {
		http.Error(w, `{"error":"Base price cannot be negative"}`, http.StatusBadRequest)
		return
	}
	unit := strings.TrimSpace(input.Unit)
	if unit == "" {
		unit = "item"
	}

	var created models.Service
	err := h.DB.QueryRowContext(r.Context(),
		"INSERT INTO services (name, description, base_price, unit, is_active) VALUES ($1, $2, $3, $4, $5) RETURNING id, name, description, base_price, unit, is_active, created_at, updated_at",
		name, input.Description, input.BasePrice, unit, input.IsActive,
	).Scan(&created.ID, &created.Name, &created.Description, &created.BasePrice, &created.Unit, &created.IsActive, &created.CreatedAt, &created.UpdatedAt)

	if err != nil {
		http.Error(w, `{"error":"Could not create service (name may already exist)"}`, http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(created)
}

func (h *ServiceHandler) UpdateService(w http.ResponseWriter, r *http.Request) {
	serviceID := chi.URLParam(r, "id")
	if serviceID == "" {
		http.Error(w, `{"error":"Missing service ID"}`, http.StatusBadRequest)
		return
	}

	var input models.ServiceFormInput
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		http.Error(w, `{"error":"Invalid request payload"}`, http.StatusBadRequest)
		return
	}

	name := strings.TrimSpace(input.Name)
	if len(name) < 2 {
		http.Error(w, `{"error":"Service name is required"}`, http.StatusBadRequest)
		return
	}
	if input.BasePrice < 0 {
		http.Error(w, `{"error":"Base price cannot be negative"}`, http.StatusBadRequest)
		return
	}
	unit := strings.TrimSpace(input.Unit)
	if unit == "" {
		unit = "item"
	}

	var updated models.Service
	err := h.DB.QueryRowContext(r.Context(),
		"UPDATE services SET name = $1, description = $2, base_price = $3, unit = $4, is_active = $5, updated_at = now() WHERE id = $6 RETURNING id, name, description, base_price, unit, is_active, created_at, updated_at",
		name, input.Description, input.BasePrice, unit, input.IsActive, serviceID,
	).Scan(&updated.ID, &updated.Name, &updated.Description, &updated.BasePrice, &updated.Unit, &updated.IsActive, &updated.CreatedAt, &updated.UpdatedAt)

	if err != nil {
		http.Error(w, `{"error":"Could not update service"}`, http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(updated)
}

func (h *ServiceHandler) DeleteService(w http.ResponseWriter, r *http.Request) {
	serviceID := chi.URLParam(r, "id")
	if serviceID == "" {
		http.Error(w, `{"error":"Missing service ID"}`, http.StatusBadRequest)
		return
	}

	_, err := h.DB.ExecContext(r.Context(), "DELETE FROM services WHERE id = $1", serviceID)
	if err != nil {
		// If used by order_items, foreign key constraint prevents deletion
		http.Error(w, `{"error":"Cannot delete service because it is referenced in past orders. Deactivate it instead."}`, http.StatusConflict)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.Write([]byte(`{"message":"Service deleted successfully"}`))
}
