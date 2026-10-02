package main

import (
	"log"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"

	"sntino/core-go/internal/auth"
	"sntino/core-go/internal/config"
	"sntino/core-go/internal/database"
	"sntino/core-go/internal/handlers"
)

func main() {
	cfg := config.Load()

	db, err := database.Connect(cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("Database connection error: %v", err)
	}
	defer db.Close()

	r := chi.NewRouter()

	// Global Middlewares
	r.Use(middleware.RequestID)
	r.Use(middleware.RealIP)
	r.Use(middleware.Logger)
	r.Use(middleware.Recoverer)

	// CORS Setup
	r.Use(cors.Handler(cors.Options{
		AllowedOrigins:   cfg.CORSAllowedOrigins,
		AllowedMethods:   []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Accept", "Authorization", "Content-Type", "X-CSRF-Token"},
		ExposedHeaders:   []string{"Link"},
		AllowCredentials: true,
		MaxAge:           300,
	}))

	// Handlers
	authHandler := handlers.NewAuthHandler(db, cfg)
	serviceHandler := handlers.NewServiceHandler(db)
	orderHandler := handlers.NewOrderHandler(db, cfg)
	adminHandler := handlers.NewAdminHandler(db, cfg)

	// API Routes
	r.Route("/api/v1", func(r chi.Router) {
		// Health check
		r.Get("/health", func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Content-Type", "application/json")
			w.Write([]byte(`{"status":"ok","service":"sntino-core-go"}`))
		})

		// Public Auth
		r.Post("/auth/signup", authHandler.Signup)
		r.Post("/auth/login", authHandler.Login)
		r.Post("/auth/logout", authHandler.Logout)

		// Public Services
		r.Get("/services", serviceHandler.ListPublicServices)

		// Authenticated Routes (Customer & Admin)
		r.Group(func(r chi.Router) {
			r.Use(auth.RequireAuth(cfg.JWTSecret))

			r.Get("/auth/me", authHandler.Me)

			// Customer Order Booking & Views
			r.Post("/orders", orderHandler.CreateOrder)
			r.Get("/customer/orders", orderHandler.ListCustomerOrders)
			r.Get("/customer/orders/{id}", orderHandler.GetCustomerOrderDetail)

			// Admin Protected Routes
			r.Group(func(r chi.Router) {
				r.Use(auth.RequireAdmin)

				r.Get("/admin/dashboard", adminHandler.GetDashboard)
				r.Get("/admin/orders/{id}", adminHandler.GetOrderDetail)
				r.Post("/admin/orders/{id}/status", adminHandler.UpdateOrderStatus)

				r.Get("/admin/services", serviceHandler.AdminListServices)
				r.Post("/admin/services", serviceHandler.CreateService)
				r.Put("/admin/services/{id}", serviceHandler.UpdateService)
				r.Delete("/admin/services/{id}", serviceHandler.DeleteService)
			})
		})
	})

	log.Printf("Starting Sntino Core Go server on port %s...", cfg.Port)
	if err := http.ListenAndServe(":"+cfg.Port, r); err != nil {
		log.Fatalf("Server error: %v", err)
	}
}
