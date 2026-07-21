import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Alert,
  Box,
  Breadcrumbs,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Grid,
  IconButton,
  LinearProgress,
  Link,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import PauseIcon from "@mui/icons-material/Pause";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import DeleteIcon from "@mui/icons-material/Delete";
import SaveIcon from "@mui/icons-material/Save";
import { api, ApiError } from "../api/client";
import { usePoll } from "../hooks/usePoll";
import { StatusChip } from "../components/StatusChip";
import { useToast } from "../components/Toast";
import { ConfirmDialog } from "../components/ConfirmDialog";
import type { ConnectorDetail as Detail } from "../api/types";

export default function ConnectorDetail() {
  const { name = "" } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const fetcher = useCallback(() => api.getConnector(name), [name]);
  const notFoundCheck = useCallback(
    (e: unknown) => e instanceof ApiError && e.status === 404,
    [],
  );
  const { data, error, loading, refresh } = usePoll<Detail>(fetcher, 5000, {
    stopWhen: notFoundCheck,
  });
  const notFound = !data && error?.includes("(404)");
  const [tab, setTab] = useState(0);
  const [configText, setConfigText] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Seed the editor once config is first loaded (but don't clobber edits).
  useEffect(() => {
    if (data && configText === "") {
      setConfigText(JSON.stringify(data.config, null, 2));
    }
  }, [data, configText]);

  const act = async (label: string, fn: () => Promise<unknown>) => {
    try {
      await fn();
      toast(label, "success");
      refresh();
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), "error");
    }
  };

  const saveConfig = async () => {
    let parsed: Record<string, string>;
    try {
      parsed = JSON.parse(configText);
    } catch {
      toast("설정 JSON이 올바르지 않습니다.", "error");
      return;
    }
    await act("설정이 저장되었습니다.", () => api.updateConfig(name, parsed));
  };

  return (
    <Box>
      <Breadcrumbs sx={{ mb: 1 }}>
        <Link component="button" onClick={() => navigate("/connectors")} underline="hover">
          Connectors
        </Link>
        <Typography color="text.primary">{name}</Typography>
      </Breadcrumbs>

      <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2 }}>
        <Typography variant="h5" sx={{ flexGrow: 1 }}>
          {name}
        </Typography>
        {data && <StatusChip state={data.status.connector.state} />}
        <Tooltip title="Pause">
          <IconButton onClick={() => act(`${name} paused`, () => api.pause(name))}>
            <PauseIcon />
          </IconButton>
        </Tooltip>
        <Tooltip title="Resume">
          <IconButton onClick={() => act(`${name} resumed`, () => api.resume(name))}>
            <PlayArrowIcon />
          </IconButton>
        </Tooltip>
        <Tooltip title="Restart">
          <IconButton onClick={() => act(`${name} restarting`, () => api.restart(name))}>
            <RestartAltIcon />
          </IconButton>
        </Tooltip>
        <Tooltip title="Delete">
          <IconButton color="error" onClick={() => setConfirmDelete(true)}>
            <DeleteIcon />
          </IconButton>
        </Tooltip>
      </Stack>

      {loading && !data && <LinearProgress sx={{ mb: 2 }} />}

      {notFound && (
        <Alert
          severity="warning"
          sx={{ mb: 2 }}
          action={
            <Button color="inherit" size="small" onClick={() => navigate("/connectors")}>
              목록으로
            </Button>
          }
        >
          "{name}" 커넥터를 찾을 수 없습니다. 삭제되었거나 아직 등록되지 않았습니다.
        </Alert>
      )}
      {error && !notFound && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {!notFound && (
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
          <Tab label="Overview" />
          <Tab label="Tasks" />
          <Tab label="Config" />
        </Tabs>
      )}

      {tab === 0 && data && (
        <Grid container spacing={2}>
          <Grid item xs={12} md={6}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Status
                </Typography>
                <Stack spacing={1}>
                  <Row label="Type" value={data.status.type} />
                  <Row label="Connector state" value={data.status.connector.state} />
                  <Row label="Worker" value={data.status.connector.worker_id} />
                  <Row label="Class" value={data.config["connector.class"] ?? "-"} />
                </Stack>
                {data.status.connector.trace && (
                  <Alert severity="error" sx={{ mt: 2, whiteSpace: "pre-wrap" }}>
                    {data.status.connector.trace}
                  </Alert>
                )}
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} md={6}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Topics
                </Typography>
                {data.topics.length === 0 ? (
                  <Typography color="text.secondary" variant="body2">
                    활성 토픽 정보가 없습니다.
                  </Typography>
                ) : (
                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                    {data.topics.map((t) => (
                      <Chip key={t} label={t} size="small" />
                    ))}
                  </Stack>
                )}
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}

      {tab === 1 && data && (
        <Card>
          <CardContent>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Task</TableCell>
                  <TableCell>State</TableCell>
                  <TableCell>Worker</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.status.tasks.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell>#{t.id}</TableCell>
                    <TableCell>
                      <StatusChip state={t.state} />
                    </TableCell>
                    <TableCell>{t.worker_id}</TableCell>
                    <TableCell align="right">
                      <Button
                        size="small"
                        startIcon={<RestartAltIcon />}
                        onClick={() => act(`task #${t.id} restarting`, () => api.restartTask(name, t.id))}
                      >
                        Restart
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {data.status.tasks.some((t) => t.trace) && (
              <>
                <Divider sx={{ my: 2 }} />
                {data.status.tasks
                  .filter((t) => t.trace)
                  .map((t) => (
                    <Alert key={t.id} severity="error" sx={{ mb: 1, whiteSpace: "pre-wrap" }}>
                      Task #{t.id}: {t.trace}
                    </Alert>
                  ))}
              </>
            )}
          </CardContent>
        </Card>
      )}

      {tab === 2 && (
        <Card>
          <CardContent>
            <Stack direction="row" alignItems="center" sx={{ mb: 1 }}>
              <Typography variant="h6" sx={{ flexGrow: 1 }}>
                Configuration (JSON)
              </Typography>
              <Button variant="contained" startIcon={<SaveIcon />} onClick={saveConfig}>
                Save
              </Button>
            </Stack>
            <TextField
              multiline
              fullWidth
              minRows={16}
              value={configText}
              onChange={(e) => setConfigText(e.target.value)}
              slotProps={{ htmlInput: { style: { fontFamily: "monospace", fontSize: 13 } } }}
            />
          </CardContent>
        </Card>
      )}

      <ConfirmDialog
        open={confirmDelete}
        title="커넥터 삭제"
        message={`"${name}" 커넥터를 삭제할까요?`}
        confirmLabel="삭제"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          setConfirmDelete(false);
          try {
            await api.remove(name);
            toast(`${name} deleted`, "success");
            navigate("/connectors");
          } catch (e) {
            toast(e instanceof Error ? e.message : String(e), "error");
          }
        }}
      />
    </Box>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <Stack direction="row" spacing={2}>
      <Typography variant="body2" color="text.secondary" sx={{ minWidth: 130 }}>
        {label}
      </Typography>
      <Typography variant="body2" sx={{ fontFamily: "monospace" }}>
        {value}
      </Typography>
    </Stack>
  );
}
