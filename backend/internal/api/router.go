package api

import (
	"io/fs"
	"net/http"
	"strings"
)

// NewRouter wires the /api routes (Go 1.22 method+pattern mux) and mounts the
// embedded SPA with history-fallback for everything else.
func NewRouter(h *Handlers, spa fs.FS) http.Handler {
	mux := http.NewServeMux()

	mux.HandleFunc("GET /api/health", h.Health)
	mux.HandleFunc("GET /api/cluster", h.Cluster)
	mux.HandleFunc("GET /api/connector-plugins", h.Plugins)
	mux.HandleFunc("PUT /api/connector-plugins/{type}/config/validate", func(w http.ResponseWriter, r *http.Request) {
		h.Validate(w, r, r.PathValue("type"))
	})

	mux.HandleFunc("GET /api/connectors", h.ListConnectors)
	mux.HandleFunc("POST /api/connectors", h.CreateConnector)
	mux.HandleFunc("GET /api/connectors/{name}", func(w http.ResponseWriter, r *http.Request) {
		h.GetConnector(w, r, r.PathValue("name"))
	})
	mux.HandleFunc("PUT /api/connectors/{name}/config", func(w http.ResponseWriter, r *http.Request) {
		h.UpdateConfig(w, r, r.PathValue("name"))
	})
	mux.HandleFunc("PUT /api/connectors/{name}/pause", func(w http.ResponseWriter, r *http.Request) {
		h.Pause(w, r, r.PathValue("name"))
	})
	mux.HandleFunc("PUT /api/connectors/{name}/resume", func(w http.ResponseWriter, r *http.Request) {
		h.Resume(w, r, r.PathValue("name"))
	})
	mux.HandleFunc("POST /api/connectors/{name}/restart", func(w http.ResponseWriter, r *http.Request) {
		h.Restart(w, r, r.PathValue("name"))
	})
	mux.HandleFunc("POST /api/connectors/{name}/tasks/{id}/restart", func(w http.ResponseWriter, r *http.Request) {
		h.RestartTask(w, r, r.PathValue("name"), r.PathValue("id"))
	})
	mux.HandleFunc("DELETE /api/connectors/{name}", func(w http.ResponseWriter, r *http.Request) {
		h.DeleteConnector(w, r, r.PathValue("name"))
	})

	// Everything that isn't /api is served by the SPA handler.
	mux.Handle("/", spaHandler(spa))
	return mux
}

// spaHandler serves static assets and falls back to index.html so client-side
// routes (e.g. /connectors/foo) resolve to the app shell.
func spaHandler(spa fs.FS) http.Handler {
	fileServer := http.FileServer(http.FS(spa))
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		reqPath := strings.TrimPrefix(r.URL.Path, "/")
		if reqPath == "" {
			reqPath = "index.html"
		}
		if _, err := fs.Stat(spa, reqPath); err != nil {
			// Not a real asset: serve the SPA shell.
			r2 := r.Clone(r.Context())
			r2.URL.Path = "/"
			serveIndex(w, r2, spa)
			return
		}
		fileServer.ServeHTTP(w, r)
	})
}

func serveIndex(w http.ResponseWriter, r *http.Request, spa fs.FS) {
	data, err := fs.ReadFile(spa, "index.html")
	if err != nil {
		http.Error(w, "SPA not built", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	_, _ = w.Write(data)
}
