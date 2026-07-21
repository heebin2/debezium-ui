import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Chip,
  IconButton,
  LinearProgress,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import PauseIcon from "@mui/icons-material/Pause";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import DeleteIcon from "@mui/icons-material/Delete";
import RefreshIcon from "@mui/icons-material/Refresh";
import { api } from "../api/client";
import { usePoll } from "../hooks/usePoll";
import { StatusChip } from "../components/StatusChip";
import { useToast } from "../components/Toast";
import { ConfirmDialog } from "../components/ConfirmDialog";
import type { ConnectorSummary } from "../api/types";

export default function Connectors() {
  const navigate = useNavigate();
  const toast = useToast();
  const fetcher = useCallback(() => api.listConnectors(), []);
  const { data, error, loading, refresh } = usePoll<ConnectorSummary[]>(fetcher);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const act = async (label: string, fn: () => Promise<unknown>) => {
    try {
      await fn();
      toast(label, "success");
      refresh();
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), "error");
    }
  };

  const rows = data ?? [];

  return (
    <Box>
      <Stack direction="row" alignItems="center" sx={{ mb: 2 }}>
        <Typography variant="h5" sx={{ flexGrow: 1 }}>
          Connectors
        </Typography>
        <Tooltip title="Refresh">
          <IconButton onClick={refresh}>
            <RefreshIcon />
          </IconButton>
        </Tooltip>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => navigate("/connectors/new")}
        >
          Create connector
        </Button>
      </Stack>

      {loading && <LinearProgress sx={{ mb: 2 }} />}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <TableContainer component={Paper} variant="outlined">
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Type</TableCell>
              <TableCell>State</TableCell>
              <TableCell>Tasks</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.length === 0 && !loading && (
              <TableRow>
                <TableCell colSpan={5}>
                  <Typography color="text.secondary" sx={{ py: 2, textAlign: "center" }}>
                    등록된 커넥터가 없습니다. "Create connector"로 시작하세요.
                  </Typography>
                </TableCell>
              </TableRow>
            )}
            {rows.map((c) => (
              <TableRow key={c.name} hover>
                <TableCell>
                  <Button
                    variant="text"
                    onClick={() => navigate(`/connectors/${encodeURIComponent(c.name)}`)}
                    sx={{ textTransform: "none", fontWeight: 600 }}
                  >
                    {c.name}
                  </Button>
                </TableCell>
                <TableCell>
                  <Chip label={c.type || "?"} size="small" variant="outlined" />
                </TableCell>
                <TableCell>
                  <StatusChip state={c.state} />
                </TableCell>
                <TableCell>
                  {c.runningTasks}/{c.tasks}
                  {c.failedTasks > 0 && (
                    <Chip label={`${c.failedTasks} failed`} color="error" size="small" sx={{ ml: 1 }} />
                  )}
                </TableCell>
                <TableCell align="right">
                  <Tooltip title="Pause">
                    <IconButton onClick={() => act(`${c.name} paused`, () => api.pause(c.name))}>
                      <PauseIcon />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Resume">
                    <IconButton onClick={() => act(`${c.name} resumed`, () => api.resume(c.name))}>
                      <PlayArrowIcon />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Restart">
                    <IconButton onClick={() => act(`${c.name} restarting`, () => api.restart(c.name))}>
                      <RestartAltIcon />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Delete">
                    <IconButton color="error" onClick={() => setConfirmDelete(c.name)}>
                      <DeleteIcon />
                    </IconButton>
                  </Tooltip>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <ConfirmDialog
        open={confirmDelete !== null}
        title="커넥터 삭제"
        message={`"${confirmDelete}" 커넥터를 삭제할까요? 이 작업은 되돌릴 수 없습니다.`}
        confirmLabel="삭제"
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => {
          const name = confirmDelete!;
          setConfirmDelete(null);
          act(`${name} deleted`, () => api.remove(name));
        }}
      />
    </Box>
  );
}
