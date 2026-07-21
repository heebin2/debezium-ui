// Package connect is a thin client over the Kafka Connect REST API, which is
// where Debezium source/sink connectors are deployed and managed.
package connect

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

// Client talks to a single Kafka Connect worker (or a cluster behind a LB).
type Client struct {
	baseURL string
	http    *http.Client
}

// New returns a Client pointed at baseURL, e.g. "http://connect:8083".
func New(baseURL string) *Client {
	return &Client{
		baseURL: strings.TrimRight(baseURL, "/"),
		http:    &http.Client{Timeout: 15 * time.Second},
	}
}

// APIError carries the HTTP status and body of a non-2xx Connect response so
// the UI can surface Connect's own error message.
type APIError struct {
	Status int
	Body   string
}

func (e *APIError) Error() string {
	return fmt.Sprintf("connect responded %d: %s", e.Status, e.Body)
}

// ---- Response models ---------------------------------------------------------

// ClusterInfo is the payload of the Connect root endpoint.
type ClusterInfo struct {
	Version        string `json:"version"`
	Commit         string `json:"commit"`
	KafkaClusterID string `json:"kafka_cluster_id"`
}

// ConnectorState is a task or connector state plus its worker id.
type ConnectorState struct {
	State    string `json:"state"`
	WorkerID string `json:"worker_id"`
	Trace    string `json:"trace,omitempty"`
}

// TaskState describes a single connector task.
type TaskState struct {
	ID       int    `json:"id"`
	State    string `json:"state"`
	WorkerID string `json:"worker_id"`
	Trace    string `json:"trace,omitempty"`
}

// ConnectorStatus is the /status payload of a connector.
type ConnectorStatus struct {
	Name      string         `json:"name"`
	Type      string         `json:"type"`
	Connector ConnectorState `json:"connector"`
	Tasks     []TaskState    `json:"tasks"`
}

// ConnectorInfo is the config-side view of a connector.
type ConnectorInfo struct {
	Name   string            `json:"name"`
	Config map[string]string `json:"config"`
	Type   string            `json:"type"`
	Tasks  []struct {
		Connector string `json:"connector"`
		Task      int    `json:"task"`
	} `json:"tasks"`
}

// ConnectorExpanded merges the info+status expansion returned by
// GET /connectors?expand=info&expand=status.
type ConnectorExpanded struct {
	Info   ConnectorInfo   `json:"info"`
	Status ConnectorStatus `json:"status"`
}

// ---- Requests ----------------------------------------------------------------

func (c *Client) do(ctx context.Context, method, path string, body any) ([]byte, error) {
	var reader io.Reader
	if body != nil {
		buf, err := json.Marshal(body)
		if err != nil {
			return nil, err
		}
		reader = bytes.NewReader(buf)
	}
	req, err := http.NewRequestWithContext(ctx, method, c.baseURL+path, reader)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Accept", "application/json")
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	resp, err := c.http.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	data, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, err
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return nil, &APIError{Status: resp.StatusCode, Body: string(data)}
	}
	return data, nil
}

// Root returns cluster/version info.
func (c *Client) Root(ctx context.Context) (*ClusterInfo, error) {
	data, err := c.do(ctx, http.MethodGet, "/", nil)
	if err != nil {
		return nil, err
	}
	var info ClusterInfo
	if err := json.Unmarshal(data, &info); err != nil {
		return nil, err
	}
	return &info, nil
}

// ListExpanded returns every connector with its info and status in one call.
func (c *Client) ListExpanded(ctx context.Context) (map[string]ConnectorExpanded, error) {
	data, err := c.do(ctx, http.MethodGet, "/connectors?expand=info&expand=status", nil)
	if err != nil {
		return nil, err
	}
	out := map[string]ConnectorExpanded{}
	if err := json.Unmarshal(data, &out); err != nil {
		return nil, err
	}
	return out, nil
}

// Status returns a single connector's status.
func (c *Client) Status(ctx context.Context, name string) (*ConnectorStatus, error) {
	data, err := c.do(ctx, http.MethodGet, "/connectors/"+url.PathEscape(name)+"/status", nil)
	if err != nil {
		return nil, err
	}
	var st ConnectorStatus
	if err := json.Unmarshal(data, &st); err != nil {
		return nil, err
	}
	return &st, nil
}

// Config returns a connector's current config map.
func (c *Client) Config(ctx context.Context, name string) (map[string]string, error) {
	data, err := c.do(ctx, http.MethodGet, "/connectors/"+url.PathEscape(name)+"/config", nil)
	if err != nil {
		return nil, err
	}
	cfg := map[string]string{}
	if err := json.Unmarshal(data, &cfg); err != nil {
		return nil, err
	}
	return cfg, nil
}

// Topics returns the topics a connector is actively using (Connect 2.5+).
func (c *Client) Topics(ctx context.Context, name string) ([]string, error) {
	data, err := c.do(ctx, http.MethodGet, "/connectors/"+url.PathEscape(name)+"/topics", nil)
	if err != nil {
		return nil, err
	}
	// Shape: {"<name>": {"topics": ["t1","t2"]}}
	var wrap map[string]struct {
		Topics []string `json:"topics"`
	}
	if err := json.Unmarshal(data, &wrap); err != nil {
		return nil, err
	}
	if entry, ok := wrap[name]; ok {
		return entry.Topics, nil
	}
	return []string{}, nil
}

// CreateRequest is the body of POST /connectors.
type CreateRequest struct {
	Name   string            `json:"name"`
	Config map[string]string `json:"config"`
}

// Create registers a new connector.
func (c *Client) Create(ctx context.Context, req CreateRequest) (*ConnectorInfo, error) {
	data, err := c.do(ctx, http.MethodPost, "/connectors", req)
	if err != nil {
		return nil, err
	}
	var info ConnectorInfo
	if err := json.Unmarshal(data, &info); err != nil {
		return nil, err
	}
	return &info, nil
}

// UpdateConfig replaces a connector's config (creates it if absent).
func (c *Client) UpdateConfig(ctx context.Context, name string, cfg map[string]string) (*ConnectorInfo, error) {
	data, err := c.do(ctx, http.MethodPut, "/connectors/"+url.PathEscape(name)+"/config", cfg)
	if err != nil {
		return nil, err
	}
	var info ConnectorInfo
	if err := json.Unmarshal(data, &info); err != nil {
		return nil, err
	}
	return &info, nil
}

// Pause pauses a connector and its tasks.
func (c *Client) Pause(ctx context.Context, name string) error {
	_, err := c.do(ctx, http.MethodPut, "/connectors/"+url.PathEscape(name)+"/pause", nil)
	return err
}

// Resume resumes a paused connector.
func (c *Client) Resume(ctx context.Context, name string) error {
	_, err := c.do(ctx, http.MethodPut, "/connectors/"+url.PathEscape(name)+"/resume", nil)
	return err
}

// Restart restarts a connector; includeTasks/onlyFailed map to Connect query params.
func (c *Client) Restart(ctx context.Context, name string, includeTasks, onlyFailed bool) error {
	q := fmt.Sprintf("?includeTasks=%t&onlyFailed=%t", includeTasks, onlyFailed)
	_, err := c.do(ctx, http.MethodPost, "/connectors/"+url.PathEscape(name)+"/restart"+q, nil)
	return err
}

// RestartTask restarts a single task by id.
func (c *Client) RestartTask(ctx context.Context, name string, taskID int) error {
	path := fmt.Sprintf("/connectors/%s/tasks/%d/restart", url.PathEscape(name), taskID)
	_, err := c.do(ctx, http.MethodPost, path, nil)
	return err
}

// Delete removes a connector.
func (c *Client) Delete(ctx context.Context, name string) error {
	_, err := c.do(ctx, http.MethodDelete, "/connectors/"+url.PathEscape(name), nil)
	return err
}

// Plugin describes an installed connector plugin.
type Plugin struct {
	Class   string `json:"class"`
	Type    string `json:"type"`
	Version string `json:"version"`
}

// Plugins lists installed connector plugins.
func (c *Client) Plugins(ctx context.Context) ([]Plugin, error) {
	data, err := c.do(ctx, http.MethodGet, "/connector-plugins", nil)
	if err != nil {
		return nil, err
	}
	var plugins []Plugin
	if err := json.Unmarshal(data, &plugins); err != nil {
		return nil, err
	}
	return plugins, nil
}

// Validate posts a config to the plugin validator and returns the raw result
// (error counts + per-field messages) untouched for the UI to render.
func (c *Client) Validate(ctx context.Context, pluginType string, cfg map[string]string) (json.RawMessage, error) {
	path := "/connector-plugins/" + url.PathEscape(pluginType) + "/config/validate"
	data, err := c.do(ctx, http.MethodPut, path, cfg)
	if err != nil {
		return nil, err
	}
	return json.RawMessage(data), nil
}
