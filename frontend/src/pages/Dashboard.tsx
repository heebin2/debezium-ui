import { useCallback } from "react";
import {
  Alert,
  Box,
  Card,
  CardContent,
  Grid,
  LinearProgress,
  Stack,
  Typography,
} from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PauseCircleIcon from "@mui/icons-material/PauseCircle";
import ErrorIcon from "@mui/icons-material/Error";
import CableIcon from "@mui/icons-material/Cable";
import { api } from "../api/client";
import { usePoll } from "../hooks/usePoll";
import type { ConnectorSummary } from "../api/types";

function StatCard({
  label,
  value,
  color,
  icon,
}: {
  label: string;
  value: number | string;
  color: string;
  icon: React.ReactNode;
}) {
  return (
    <Card>
      <CardContent>
        <Stack direction="row" spacing={2} alignItems="center">
          <Box sx={{ color, display: "flex" }}>{icon}</Box>
          <Box>
            <Typography variant="h4" fontWeight={700}>
              {value}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {label}
            </Typography>
          </Box>
        </Stack>
      </CardContent>
    </Card>
  );
}

export default function Dashboard() {
  const connectorsFetch = useCallback(() => api.listConnectors(), []);
  const clusterFetch = useCallback(() => api.cluster(), []);
  const { data: connectors, error, loading } = usePoll<ConnectorSummary[]>(connectorsFetch);
  const { data: cluster } = usePoll(clusterFetch, 15000);

  const list = connectors ?? [];
  const running = list.filter((c) => c.state === "RUNNING").length;
  const paused = list.filter((c) => c.state === "PAUSED").length;
  const failed =
    list.filter((c) => c.state === "FAILED").length +
    list.filter((c) => c.failedTasks > 0).length;

  return (
    <Box>
      <Typography variant="h5" gutterBottom>
        Dashboard
      </Typography>
      {loading && <LinearProgress sx={{ mb: 2 }} />}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          Kafka Connect에 연결할 수 없습니다: {error}
        </Alert>
      )}

      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Total connectors" value={list.length} color="#5c6bc0" icon={<CableIcon fontSize="large" />} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Running" value={running} color="#2e7d32" icon={<CheckCircleIcon fontSize="large" />} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Paused" value={paused} color="#ed6c02" icon={<PauseCircleIcon fontSize="large" />} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Failed" value={failed} color="#c62828" icon={<ErrorIcon fontSize="large" />} />
        </Grid>
      </Grid>

      <Card>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Kafka Connect cluster
          </Typography>
          {cluster ? (
            <Stack spacing={0.5}>
              <Typography variant="body2">Version: {cluster.version}</Typography>
              <Typography variant="body2">Kafka cluster ID: {cluster.kafka_cluster_id}</Typography>
              <Typography variant="body2" color="text.secondary">
                Commit: {cluster.commit}
              </Typography>
            </Stack>
          ) : (
            <Typography variant="body2" color="text.secondary">
              클러스터 정보를 불러오는 중…
            </Typography>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
