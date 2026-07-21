package api

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/heebin2/debezium-ui/backend/internal/connect"
)

// fakeConnect returns an httptest server that mimics the Kafka Connect REST API
// endpoints the handlers depend on.
func fakeConnect(t *testing.T) *httptest.Server {
	t.Helper()
	mux := http.NewServeMux()
	mux.HandleFunc("/connectors", func(w http.ResponseWriter, r *http.Request) {
		// Only the expand form is used by ListConnectors.
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{
			"src": {
				"info": {"name":"src","type":"source","config":{"connector.class":"io.debezium.connector.mysql.MySqlConnector"},"tasks":[]},
				"status": {"name":"src","type":"source","connector":{"state":"RUNNING","worker_id":"w1"},"tasks":[{"id":0,"state":"RUNNING","worker_id":"w1"},{"id":1,"state":"FAILED","worker_id":"w1"}]}
			}
		}`))
	})
	return httptest.NewServer(mux)
}

func TestListConnectors(t *testing.T) {
	ts := fakeConnect(t)
	defer ts.Close()

	h := &Handlers{Connect: connect.New(ts.URL)}
	rec := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodGet, "/api/connectors", nil)

	h.ListConnectors(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200 (body: %s)", rec.Code, rec.Body.String())
	}

	var rows []connectorSummary
	if err := json.Unmarshal(rec.Body.Bytes(), &rows); err != nil {
		t.Fatalf("decode: %v", err)
	}
	if len(rows) != 1 {
		t.Fatalf("rows = %d, want 1", len(rows))
	}
	got := rows[0]
	if got.Name != "src" || got.Type != "source" {
		t.Errorf("name/type = %q/%q", got.Name, got.Type)
	}
	if got.Tasks != 2 || got.RunningTasks != 1 || got.FailedTasks != 1 {
		t.Errorf("task counts = total %d, running %d, failed %d; want 2/1/1",
			got.Tasks, got.RunningTasks, got.FailedTasks)
	}
}

func TestListConnectorsForwardsConnectError(t *testing.T) {
	// A Connect worker that always 500s should surface as a bad-gateway-ish error.
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		http.Error(w, "boom", http.StatusInternalServerError)
	}))
	defer ts.Close()

	h := &Handlers{Connect: connect.New(ts.URL)}
	rec := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodGet, "/api/connectors", nil)

	h.ListConnectors(rec, req)

	if rec.Code == http.StatusOK {
		t.Fatalf("expected non-200 when Connect fails, got 200")
	}
}
