package main

import (
	"fmt"
	"log"
	"os"
	"strings"

	"sntino/core-go/internal/auth"
	"sntino/core-go/internal/config"
	"sntino/core-go/internal/database"
)

func main() {
	if len(os.Args) < 3 {
		fmt.Println("Usage: go run cmd/create-admin/main.go <email> <password>")
		os.Exit(1)
	}

	email := strings.ToLower(strings.TrimSpace(os.Args[1]))
	password := os.Args[2]

	if len(password) < 8 {
		log.Fatal("Password must be at least 8 characters.")
	}

	cfg := config.Load()
	db, err := database.Connect(cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("Database connection failed: %v", err)
	}
	defer db.Close()

	hash, err := auth.HashPassword(password)
	if err != nil {
		log.Fatalf("Hashing failed: %v", err)
	}

	// Insert or promote user to admin
	query := `
		INSERT INTO users (email, password_hash, role)
		VALUES ($1, $2, 'admin')
		ON CONFLICT (email) DO UPDATE
		SET password_hash = EXCLUDED.password_hash, role = 'admin', updated_at = now()
		RETURNING id
	`

	var userID string
	err = db.QueryRow(query, email, hash).Scan(&userID)
	if err != nil {
		log.Fatalf("Failed to create admin user: %v", err)
	}

	fmt.Printf("Success! %s is now an admin (User ID: %s).\n", email, userID)
}
