// Shared types mirroring the Go backend's JSON payloads.

export interface ConnectorSummary {
  name: string;
  type: string; // "source" | "sink"
  class: string;
  state: string; // RUNNING | PAUSED | FAILED | UNASSIGNED
  workerId: string;
  tasks: number;
  runningTasks: number;
  failedTasks: number;
}

export interface TaskState {
  id: number;
  state: string;
  worker_id: string;
  trace?: string;
}

export interface ConnectorStatus {
  name: string;
  type: string;
  connector: { state: string; worker_id: string; trace?: string };
  tasks: TaskState[];
}

export interface ConnectorDetail {
  name: string;
  config: Record<string, string>;
  status: ConnectorStatus;
  topics: string[];
}

export interface ClusterInfo {
  version: string;
  commit: string;
  kafka_cluster_id: string;
}

export interface Plugin {
  class: string;
  type: string;
  version: string;
}

export interface Health {
  status: string;
  connect: {
    reachable: boolean;
    version?: string;
    kafkaClusterId?: string;
    error?: string;
  };
}
