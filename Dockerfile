# syntax=docker/dockerfile:1

# ---- Stage 1: build the React SPA ----
FROM node:20-alpine AS frontend
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json* ./
RUN npm install
COPY frontend/ ./
RUN npm run build

# ---- Stage 2: build the Go binary with the SPA embedded ----
FROM golang:1.22-alpine AS backend
WORKDIR /app/backend
COPY backend/go.mod ./
# (no external deps; go.sum absent by design)
RUN go mod download
COPY backend/ ./
# Replace the placeholder dist with the freshly built SPA, then embed + compile.
RUN rm -rf internal/web/dist
COPY --from=frontend /app/frontend/dist ./internal/web/dist
RUN CGO_ENABLED=0 GOOS=linux go build -ldflags="-s -w" -o /debezium-ui .

# ---- Stage 3: minimal runtime ----
FROM gcr.io/distroless/static-debian12
COPY --from=backend /debezium-ui /debezium-ui
ENV PORT=8080 CONNECT_URL=http://connect:8083
EXPOSE 8080
ENTRYPOINT ["/debezium-ui"]
