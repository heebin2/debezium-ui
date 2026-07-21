// Package api exposes the Debezium management REST API consumed by the SPA.
package api

import (
	"encoding/json"
	"errors"
	"net/http"
	"sort"
	"strconv"

	"github.com/heebin2/debezium-ui/backend/internal/connect"
)

// Handlers holds dependencies shared by the HTTP handlers.
type Handlers struct {
	Connect *connect.Client
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

// writeErr maps errors to a JSON error body, forwarding Connect's own status.
func writeErr(w http.ResponseWriter, err error) {
	var apiErr *connect.APIError
	if errors.As(err, &apiErr) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(apiErr.Status)
		_ = json.NewEncoder(w).Encode(map[string]any{
			"error":  "connect_error",
			"status": apiErr.Status,
			"detail": apiErr.Body,
		})
		return
	}
	writeJSON(w, http.StatusBadGateway, map[string]string{"error": err.Error()})
}

// Health reports UI liveness and whether Connect is reachable.
func (h *Handlers) Health(w http.ResponseWriter, r *http.Request) {
	resp := map[string]any{"status": "ok"}
	if info, err := h.Connect.Root(r.Context()); err != nil {
		resp["connect"] = map[string]any{"reachable": false, "error": err.Error()}
	} else {
		resp["connect"] = map[string]any{"reachable": true, "version": info.Version, "kafkaClusterId": info.KafkaClusterID}
	}
	writeJSON(w, http.StatusOK, resp)
}

// Cluster returns Kafka Connect root/version info.
func (h *Handlers) Cluster(w http.ResponseWriter, r *http.Request) {
	info, err := h.Connect.Root(r.Context())
	if err != nil {
		writeErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, info)
}

// connectorSummary is the flattened row rendered in the connectors table.
type connectorSummary struct {
	Name         string `json:"name"`
	Type         string `json:"type"`
	Class        string `json:"class"`
	State        string `json:"state"`
	WorkerID     string `json:"workerId"`
	Tasks        int    `json:"tasks"`
	RunningTasks int    `json:"runningTasks"`
	FailedTasks  int    `json:"failedTasks"`
}

// ListConnectors returns a summary row per connector (info+status merged).
func (h *Handlers) ListConnectors(w http.ResponseWriter, r *http.Request) {
	expanded, err := h.Connect.ListExpanded(r.Context())
	if err != nil {
		writeErr(w, err)
		return
	}
	out := make([]connectorSummary, 0, len(expanded))
	for name, e := range expanded {
		row := connectorSummary{
			Name:     name,
			Type:     e.Status.Type,
			Class:    e.Info.Config["connector.class"],
			State:    e.Status.Connector.State,
			WorkerID: e.Status.Connector.WorkerID,
			Tasks:    len(e.Status.Tasks),
		}
		for _, t := range e.Status.Tasks {
			switch t.State {
			case "RUNNING":
				row.RunningTasks++
			case "FAILED":
				row.FailedTasks++
			}
		}
		out = append(out, row)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Name < out[j].Name })
	writeJSON(w, http.StatusOK, out)
}

// GetConnector returns config + status + topics for one connector.
func (h *Handlers) GetConnector(w http.ResponseWriter, r *http.Request, name string) {
	cfg, err := h.Connect.Config(r.Context(), name)
	if err != nil {
		writeErr(w, err)
		return
	}
	status, err := h.Connect.Status(r.Context(), name)
	if err != nil {
		writeErr(w, err)
		return
	}
	// Topics endpoint may be unsupported/empty; treat failure as no topics.
	topics, err := h.Connect.Topics(r.Context(), name)
	if err != nil {
		topics = []string{}
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"name":   name,
		"config": cfg,
		"status": status,
		"topics": topics,
	})
}

// CreateConnector registers a connector from {name, config}.
func (h *Handlers) CreateConnector(w http.ResponseWriter, r *http.Request) {
	var req connect.CreateRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid JSON body"})
		return
	}
	if req.Name == "" || req.Config == nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "name and config are required"})
		return
	}
	info, err := h.Connect.Create(r.Context(), req)
	if err != nil {
		writeErr(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, info)
}

// UpdateConfig replaces a connector's config.
func (h *Handlers) UpdateConfig(w http.ResponseWriter, r *http.Request, name string) {
	cfg := map[string]string{}
	if err := json.NewDecoder(r.Body).Decode(&cfg); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid JSON body"})
		return
	}
	info, err := h.Connect.UpdateConfig(r.Context(), name, cfg)
	if err != nil {
		writeErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, info)
}

// Pause pauses a connector.
func (h *Handlers) Pause(w http.ResponseWriter, r *http.Request, name string) {
	if err := h.Connect.Pause(r.Context(), name); err != nil {
		writeErr(w, err)
		return
	}
	writeJSON(w, http.StatusAccepted, map[string]string{"status": "pausing"})
}

// Resume resumes a connector.
func (h *Handlers) Resume(w http.ResponseWriter, r *http.Request, name string) {
	if err := h.Connect.Resume(r.Context(), name); err != nil {
		writeErr(w, err)
		return
	}
	writeJSON(w, http.StatusAccepted, map[string]string{"status": "resuming"})
}

// Restart restarts a connector (includeTasks/onlyFailed via query string).
func (h *Handlers) Restart(w http.ResponseWriter, r *http.Request, name string) {
	includeTasks := r.URL.Query().Get("includeTasks") != "false"
	onlyFailed := r.URL.Query().Get("onlyFailed") == "true"
	if err := h.Connect.Restart(r.Context(), name, includeTasks, onlyFailed); err != nil {
		writeErr(w, err)
		return
	}
	writeJSON(w, http.StatusAccepted, map[string]string{"status": "restarting"})
}

// RestartTask restarts a single task.
func (h *Handlers) RestartTask(w http.ResponseWriter, r *http.Request, name, taskID string) {
	id, err := strconv.Atoi(taskID)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid task id"})
		return
	}
	if err := h.Connect.RestartTask(r.Context(), name, id); err != nil {
		writeErr(w, err)
		return
	}
	writeJSON(w, http.StatusAccepted, map[string]string{"status": "restarting"})
}

// DeleteConnector removes a connector.
func (h *Handlers) DeleteConnector(w http.ResponseWriter, r *http.Request, name string) {
	if err := h.Connect.Delete(r.Context(), name); err != nil {
		writeErr(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// Plugins lists installed connector plugins.
func (h *Handlers) Plugins(w http.ResponseWriter, r *http.Request) {
	plugins, err := h.Connect.Plugins(r.Context())
	if err != nil {
		writeErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, plugins)
}

// Validate proxies a config to the plugin validator.
func (h *Handlers) Validate(w http.ResponseWriter, r *http.Request, pluginType string) {
	cfg := map[string]string{}
	if err := json.NewDecoder(r.Body).Decode(&cfg); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid JSON body"})
		return
	}
	result, err := h.Connect.Validate(r.Context(), pluginType, cfg)
	if err != nil {
		writeErr(w, err)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(result)
}
