import type {
  ClusterInfo,
  ConnectorDetail,
  ConnectorSummary,
  Health,
  Plugin,
} from "./types";

// ApiError surfaces the Kafka Connect status + detail forwarded by the backend.
export class ApiError extends Error {
  status: number;
  detail?: string;
  constructor(message: string, status: number, detail?: string) {
    super(message);
    this.status = status;
    this.detail = detail;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!res.ok) {
    let detail: string | undefined;
    try {
      const body = await res.json();
      detail = body.detail ?? body.error;
    } catch {
      detail = await res.text();
    }
    throw new ApiError(`Request failed (${res.status})`, res.status, detail);
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export const api = {
  health: () => request<Health>("/health"),
  cluster: () => request<ClusterInfo>("/cluster"),
  listConnectors: () => request<ConnectorSummary[]>("/connectors"),
  getConnector: (name: string) =>
    request<ConnectorDetail>(`/connectors/${encodeURIComponent(name)}`),
  createConnector: (name: string, config: Record<string, string>) =>
    request("/connectors", {
      method: "POST",
      body: JSON.stringify({ name, config }),
    }),
  updateConfig: (name: string, config: Record<string, string>) =>
    request(`/connectors/${encodeURIComponent(name)}/config`, {
      method: "PUT",
      body: JSON.stringify(config),
    }),
  pause: (name: string) =>
    request(`/connectors/${encodeURIComponent(name)}/pause`, { method: "PUT" }),
  resume: (name: string) =>
    request(`/connectors/${encodeURIComponent(name)}/resume`, {
      method: "PUT",
    }),
  restart: (name: string) =>
    request(`/connectors/${encodeURIComponent(name)}/restart`, {
      method: "POST",
    }),
  restartTask: (name: string, taskId: number) =>
    request(
      `/connectors/${encodeURIComponent(name)}/tasks/${taskId}/restart`,
      { method: "POST" },
    ),
  remove: (name: string) =>
    request(`/connectors/${encodeURIComponent(name)}`, { method: "DELETE" }),
  plugins: () => request<Plugin[]>("/connector-plugins"),
};
