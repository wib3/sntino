package handlers

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"regexp"
	"strings"
	"time"

	"sntino/core-go/internal/auth"
	"sntino/core-go/internal/config"
	"sntino/core-go/internal/models"
)

type AuthHandler struct {
	DB     *sql.DB
	Config *config.Config
}

func NewAuthHandler(db *sql.DB, cfg *config.Config) *AuthHandler {
	return &AuthHandler{DB: db, Config: cfg}
}

func (h *AuthHandler) Signup(w http.ResponseWriter, r *http.Request) {
	var req models.SignupRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, `{"error":"Invalid JSON payload"}`, http.StatusBadRequest)
		return
	}

	fullName := strings.TrimSpace(req.FullName)
	email := strings.ToLower(strings.TrimSpace(req.Email))
	phone := normalizePhone(req.Phone)
	password := req.Password

	if len(fullName) < 2 {
		http.Error(w, `{"error":"Name must be at least 2 characters"}`, http.StatusBadRequest)
		return
	}
	if !isValidEmail(email) {
		http.Error(w, `{"error":"Please provide a valid email address"}`, http.StatusBadRequest)
		return
	}
	if len(phone) < 7 {
		http.Error(w, `{"error":"Please provide a valid phone number"}`, http.StatusBadRequest)
		return
	}
	if len(password) < 8 {
		http.Error(w, `{"error":"Password must be at least 8 characters"}`, http.StatusBadRequest)
		return
	}

	// Check if user already exists
	var existingID string
	err := h.DB.QueryRowContext(r.Context(), "SELECT id FROM users WHERE email = $1", email).Scan(&existingID)
	if err == nil {
		http.Error(w, `{"error":"An account with that email already exists"}`, http.StatusConflict)
		return
	} else if err != sql.ErrNoRows {
		http.Error(w, `{"error":"Database error checking user"}`, http.StatusInternalServerError)
		return
	}

	hashedPassword, err := auth.HashPassword(password)
	if err != nil {
		http.Error(w, `{"error":"Failed to process password"}`, http.StatusInternalServerError)
		return
	}

	// Transaction to create user and customer profile
	tx, err := h.DB.BeginTx(r.Context(), nil)
	if err != nil {
		http.Error(w, `{"error":"Could not start transaction"}`, http.StatusInternalServerError)
		return
	}
	defer tx.Rollback()

	var newUser models.User
	newUser.Email = email
	newUser.Role = "customer"
	err = tx.QueryRowContext(r.Context(),
		"INSERT INTO users (email, password_hash, role) VALUES ($1, $2, $3) RETURNING id, created_at, updated_at",
		email, hashedPassword, newUser.Role,
	).Scan(&newUser.ID, &newUser.CreatedAt, &newUser.UpdatedAt)
	if err != nil {
		http.Error(w, `{"error":"Failed to create user account"}`, http.StatusInternalServerError)
		return
	}

	// Adopt or create customer row
	var customer models.Customer
	customer.FullName = fullName
	customer.Phone = phone
	customer.Email = &email

	var existingCustID string
	// Check if customer with this phone exists and is unlinked
	err = tx.QueryRowContext(r.Context(),
		"SELECT id FROM customers WHERE phone = $1 AND user_id IS NULL ORDER BY created_at ASC LIMIT 1",
		phone,
	).Scan(&existingCustID)

	if err == nil {
		// Adopt existing customer
		err = tx.QueryRowContext(r.Context(),
			"UPDATE customers SET user_id = $1, full_name = $2, email = $3 WHERE id = $4 RETURNING id, created_at, updated_at",
			newUser.ID, fullName, email, existingCustID,
		).Scan(&customer.ID, &customer.CreatedAt, &customer.UpdatedAt)
	} else {
		// Create new customer
		err = tx.QueryRowContext(r.Context(),
			"INSERT INTO customers (user_id, full_name, phone, email) VALUES ($1, $2, $3, $4) RETURNING id, created_at, updated_at",
			newUser.ID, fullName, phone, email,
		).Scan(&customer.ID, &customer.CreatedAt, &customer.UpdatedAt)
	}

	if err != nil {
		http.Error(w, `{"error":"Failed to create customer profile"}`, http.StatusInternalServerError)
		return
	}

	if err := tx.Commit(); err != nil {
		http.Error(w, `{"error":"Failed to commit customer registration"}`, http.StatusInternalServerError)
		return
	}

	token, err := auth.GenerateToken(newUser.ID, newUser.Email, newUser.Role, h.Config.JWTSecret)
	if err != nil {
		http.Error(w, `{"error":"Failed to issue token"}`, http.StatusInternalServerError)
		return
	}

	setAuthCookie(w, token)
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(models.AuthResponse{
		Token:    token,
		User:     newUser,
		Customer: &customer,
	})
}

func (h *AuthHandler) Login(w http.ResponseWriter, r *http.Request) {
	var req models.LoginRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, `{"error":"Invalid request payload"}`, http.StatusBadRequest)
		return
	}

	email := strings.ToLower(strings.TrimSpace(req.Email))
	password := req.Password

	var user models.User
	err := h.DB.QueryRowContext(r.Context(),
		"SELECT id, email, password_hash, role, created_at, updated_at FROM users WHERE email = $1",
		email,
	).Scan(&user.ID, &user.Email, &user.PasswordHash, &user.Role, &user.CreatedAt, &user.UpdatedAt)
	if err != nil {
		http.Error(w, `{"error":"Incorrect email or password"}`, http.StatusUnauthorized)
		return
	}

	if !auth.CheckPassword(user.PasswordHash, password) {
		http.Error(w, `{"error":"Incorrect email or password"}`, http.StatusUnauthorized)
		return
	}

	// Fetch customer profile if customer
	var customer *models.Customer
	var cust models.Customer
	err = h.DB.QueryRowContext(r.Context(),
		"SELECT id, user_id, full_name, phone, email, address, created_at, updated_at FROM customers WHERE user_id = $1",
		user.ID,
	).Scan(&cust.ID, &cust.UserID, &cust.FullName, &cust.Phone, &cust.Email, &cust.Address, &cust.CreatedAt, &cust.UpdatedAt)
	if err == nil {
		customer = &cust
	}

	token, err := auth.GenerateToken(user.ID, user.Email, user.Role, h.Config.JWTSecret)
	if err != nil {
		http.Error(w, `{"error":"Failed to issue token"}`, http.StatusInternalServerError)
		return
	}

	setAuthCookie(w, token)
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(models.AuthResponse{
		Token:    token,
		User:     user,
		Customer: customer,
	})
}

func (h *AuthHandler) Me(w http.ResponseWriter, r *http.Request) {
	claims := auth.GetUserFromContext(r.Context())
	if claims == nil {
		http.Error(w, `{"error":"Not authenticated"}`, http.StatusUnauthorized)
		return
	}

	var user models.User
	err := h.DB.QueryRowContext(r.Context(),
		"SELECT id, email, role, created_at, updated_at FROM users WHERE id = $1",
		claims.UserID,
	).Scan(&user.ID, &user.Email, &user.Role, &user.CreatedAt, &user.UpdatedAt)
	if err != nil {
		http.Error(w, `{"error":"User not found"}`, http.StatusNotFound)
		return
	}

	var customer *models.Customer
	var cust models.Customer
	err = h.DB.QueryRowContext(r.Context(),
		"SELECT id, user_id, full_name, phone, email, address, created_at, updated_at FROM customers WHERE user_id = $1",
		user.ID,
	).Scan(&cust.ID, &cust.UserID, &cust.FullName, &cust.Phone, &cust.Email, &cust.Address, &cust.CreatedAt, &cust.UpdatedAt)
	if err == nil {
		customer = &cust
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"user":     user,
		"customer": customer,
	})
}

func (h *AuthHandler) Logout(w http.ResponseWriter, r *http.Request) {
	http.SetCookie(w, &http.Cookie{
		Name:     "sntino_token",
		Value:    "",
		Path:     "/",
		Expires:  time.Unix(0, 0),
		MaxAge:   -1,
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
	})
	w.Header().Set("Content-Type", "application/json")
	w.Write([]byte(`{"message":"Logged out successfully"}`))
}

func normalizePhone(p string) string {
	reg := regexp.MustCompile(`\D`)
	return reg.ReplaceAllString(p, "")
}

func isValidEmail(e string) bool {
	return len(e) >= 3 && strings.Contains(e, "@") && strings.Contains(e, ".")
}

func setAuthCookie(w http.ResponseWriter, token string) {
	http.SetCookie(w, &http.Cookie{
		Name:     "sntino_token",
		Value:    token,
		Path:     "/",
		Expires:  time.Now().Add(7 * 24 * time.Hour),
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
	})
}
