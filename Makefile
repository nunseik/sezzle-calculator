.PHONY: install run run-backend run-frontend test test-backend test-frontend lint coverage docker-build docker-run

install:
	cd frontend && npm ci

# Build the frontend and serve it from the Go server at http://localhost:8080.
run: install
	cd frontend && npm run build
	cd backend && STATIC_DIR=../frontend/dist go run ./cmd/server

run-backend:
	cd backend && go run ./cmd/server

run-frontend:
	cd frontend && npm run dev

test: test-backend test-frontend

test-backend:
	cd backend && go test ./...

test-frontend:
	cd frontend && npm test

lint:
	cd backend && test -z "$$(gofmt -l .)" && go vet ./...
	cd frontend && npm run lint && npm run typecheck

coverage:
	cd backend && go test -coverprofile=coverage.out ./... && go tool cover -html=coverage.out -o coverage.html
	cd frontend && npm run coverage

docker-build:
	docker build -t calculator .

docker-run:
	docker run --rm -p 8080:8080 calculator
