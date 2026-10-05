package models

import "time"

type User struct {
	ID           string    `json:"id"`
	Email        string    `json:"email"`
	PasswordHash string    `json:"-"`
	Role         string    `json:"role"`
	CreatedAt    time.Time `json:"created_at"`
	UpdatedAt    time.Time `json:"updated_at"`
}

type Customer struct {
	ID        string    `json:"id"`
	UserID    *string   `json:"user_id,omitempty"`
	FullName  string    `json:"full_name"`
	Phone     string    `json:"phone"`
	Email     *string   `json:"email,omitempty"`
	Address   *string   `json:"address,omitempty"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

type Service struct {
	ID          string    `json:"id"`
	Name        string    `json:"name"`
	Description *string   `json:"description,omitempty"`
	BasePrice   float64   `json:"base_price"`
	Unit        string    `json:"unit"`
	IsActive    bool      `json:"is_active"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

type Order struct {
	ID                  string               `json:"id"`
	OrderNo             string               `json:"order_no"`
	CustomerID          string               `json:"customer_id"`
	Status              string               `json:"status"`
	PickupDate          string               `json:"pickup_date"`
	PickupTimeWindow    string               `json:"pickup_time_window"`
	SpecialInstructions *string              `json:"special_instructions,omitempty"`
	CreatedAt           time.Time            `json:"created_at"`
	UpdatedAt           time.Time            `json:"updated_at"`
	Customer            *Customer            `json:"customer,omitempty"`
	Items               []OrderItem          `json:"items,omitempty"`
	History             []OrderStatusHistory `json:"history,omitempty"`
	ItemCount           int                  `json:"item_count,omitempty"`
	TotalAmount         float64              `json:"total_amount,omitempty"`
}

type OrderItem struct {
	ID           string  `json:"id"`
	OrderID      string  `json:"order_id"`
	ServiceID    string  `json:"service_id"`
	ServiceName  *string `json:"service_name,omitempty"`
	GarmentLabel string  `json:"garment_label"`
	Quantity     int     `json:"quantity"`
	UnitPrice    float64 `json:"unit_price"`
}

type OrderStatusHistory struct {
	ID        string    `json:"id"`
	OrderID   string    `json:"order_id"`
	Status    string    `json:"status"`
	Note      *string   `json:"note,omitempty"`
	ChangedBy *string   `json:"changed_by,omitempty"`
	CreatedAt time.Time `json:"created_at"`
}

// Request & Response Structs

type SignupRequest struct {
	FullName string `json:"full_name"`
	Email    string `json:"email"`
	Phone    string `json:"phone"`
	Password string `json:"password"`
}

type LoginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

type AuthResponse struct {
	Token    string    `json:"token"`
	User     User      `json:"user"`
	Customer *Customer `json:"customer,omitempty"`
}

type BookingItemInput struct {
	ServiceID    string `json:"service_id"`
	GarmentLabel string `json:"garment_label"`
	Quantity     int    `json:"quantity"`
}

type BookingRequest struct {
	FullName            string             `json:"full_name"`
	Phone               string             `json:"phone"`
	Email               *string            `json:"email,omitempty"`
	Address             *string            `json:"address,omitempty"`
	PickupDate          string             `json:"pickup_date"`
	PickupTimeWindow    string             `json:"pickup_time_window"`
	SpecialInstructions *string            `json:"special_instructions,omitempty"`
	Items               []BookingItemInput `json:"items"`
}

type BookingResponse struct {
	OrderNo string `json:"order_no"`
	OrderID string `json:"order_id"`
	Message string `json:"message"`
}

type UpdateStatusRequest struct {
	Status string  `json:"status"`
	Note   *string `json:"note,omitempty"`
}

type ServiceFormInput struct {
	Name        string  `json:"name"`
	Description *string `json:"description,omitempty"`
	BasePrice   float64 `json:"base_price"`
	Unit        string  `json:"unit"`
	IsActive    bool    `json:"is_active"`
}

type AdminDashboardStats struct {
	Received  int `json:"received"`
	Cleaning  int `json:"cleaning"`
	Ready     int `json:"ready"`
	Delivered int `json:"delivered"`
	Cancelled int `json:"cancelled"`
	NewToday  int `json:"new_today"`
	Total     int `json:"total"`
}

type AdminDashboardResponse struct {
	Orders     []Order             `json:"orders"`
	Stats      AdminDashboardStats `json:"stats"`
	Page       int                 `json:"page"`
	PerPage    int                 `json:"per_page"`
	TotalPages int                 `json:"total_pages"`
	TotalCount int                 `json:"total_count"`
}
