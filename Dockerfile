# Builds the frontend and the backend, then ships both in one small, non-root image.

# 1. Frontend: static files in /src/dist.
FROM node:lts-alpine AS frontend
WORKDIR /src
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# 2. Backend: one static binary.
FROM golang:1.24-alpine AS backend
WORKDIR /src
COPY backend/ ./
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/server ./cmd/server

# 3. Runtime: the binary serves the API and the frontend on port 8080.
FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=backend /out/server /app/server
COPY --from=frontend /src/dist /app/static
ENV PORT=8080 \
    STATIC_DIR=/app/static
EXPOSE 8080
USER nonroot:nonroot
ENTRYPOINT ["/app/server"]
