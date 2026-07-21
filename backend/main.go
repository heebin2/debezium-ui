// Command debezium-ui serves the embedded React SPA and a REST API that proxies
// the Kafka Connect API used to manage Debezium connectors.
package main

import (
	"log"
	"net/http"
	"os"
	"time"

	"github.com/heebin2/debezium-ui/backend/internal/api"
	"github.com/heebin2/debezium-ui/backend/internal/connect"
	"github.com/heebin2/debezium-ui/backend/internal/web"
)

func env(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func main() {
	connectURL := env("CONNECT_URL", "http://localhost:8083")
	port := env("PORT", "8080")

	handlers := &api.Handlers{Connect: connect.New(connectURL)}
	router := api.NewRouter(handlers, web.SPA())

	srv := &http.Server{
		Addr:              ":" + port,
		Handler:           router,
		ReadHeaderTimeout: 10 * time.Second,
	}

	log.Printf("debezium-ui listening on :%s (connect=%s)", port, connectURL)
	if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		log.Fatalf("server error: %v", err)
	}
}
