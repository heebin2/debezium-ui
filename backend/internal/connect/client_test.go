package connect

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestCreatePostsNameAndConfig(t *testing.T) {
	var gotBody CreateRequest
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost || r.URL.Path != "/connectors" {
			t.Errorf("unexpected request %s %s", r.Method, r.URL.Path)
		}
		body, _ := io.ReadAll(r.Body)
		_ = json.Unmarshal(body, &gotBody)
		w.WriteHeader(http.StatusCreated)
		_, _ = w.Write([]byte(`{"name":"c1","type":"source","config":{},"tasks":[]}`))
	}))
	defer ts.Close()

	c := New(ts.URL)
	info, err := c.Create(context.Background(), CreateRequest{
		Name:   "c1",
		Config: map[string]string{"connector.class": "X"},
	})
	if err != nil {
		t.Fatalf("Create: %v", err)
	}
	if info.Name != "c1" {
		t.Errorf("info.Name = %q, want c1", info.Name)
	}
	if gotBody.Name != "c1" || gotBody.Config["connector.class"] != "X" {
		t.Errorf("server received %+v", gotBody)
	}
}

func TestNon2xxReturnsAPIError(t *testing.T) {
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		http.Error(w, `{"message":"not found"}`, http.StatusNotFound)
	}))
	defer ts.Close()

	c := New(ts.URL)
	_, err := c.Status(context.Background(), "missing")
	if err == nil {
		t.Fatal("expected error for 404")
	}
	apiErr, ok := err.(*APIError)
	if !ok {
		t.Fatalf("error type = %T, want *APIError", err)
	}
	if apiErr.Status != http.StatusNotFound {
		t.Errorf("status = %d, want 404", apiErr.Status)
	}
}
