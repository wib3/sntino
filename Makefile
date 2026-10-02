.PHONY: up down build run-go run-worker run-frontend create-admin

# Docker Compose Commands
up:
	docker compose up --build

down:
	docker compose down

build:
	docker compose build

# Local Development Commands (without Docker)
run-go:
	cd services/core-go && go run ./cmd/server

run-worker:
	cd services/worker-py && python3 -m uvicorn app.main:app --port 8005 --reload

run-frontend:
	cd frontend && python3 -m http.server 3000

# Admin Provisioning Helper
create-admin:
	cd services/core-go && DATABASE_URL="postgres://sntino:sntinopassword@localhost:5433/sntinodb?sslmode=disable" go run ./cmd/create-admin "$(EMAIL)" "$(PASSWORD)"
