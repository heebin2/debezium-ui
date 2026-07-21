import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import SaveIcon from "@mui/icons-material/Save";
import { api } from "../api/client";
import { ApiError } from "../api/client";
import { useToast } from "../components/Toast";

// Ready-made template matching the docker-compose demo (source_message table).
const MYSQL_TEMPLATE = {
  "connector.class": "io.debezium.connector.mysql.MySqlConnector",
  "tasks.max": "1",
  "database.hostname": "mysql",
  "database.port": "3306",
  "database.user": "debezium",
  "database.password": "dbz",
  "database.server.id": "184054",
  "topic.prefix": "dbserver1",
  "database.include.list": "demo",
  "table.include.list": "demo.source_message",
  "schema.history.internal.kafka.bootstrap.servers": "kafka:9092",
  "schema.history.internal.kafka.topic": "schema-history.demo",
  "key.converter": "org.apache.kafka.connect.json.JsonConverter",
  "value.converter": "org.apache.kafka.connect.json.JsonConverter",
  "key.converter.schemas.enable": "false",
  "value.converter.schemas.enable": "false",
};

const TEMPLATES: Record<string, { name: string; config: Record<string, string> }> = {
  mysql: { name: "source-message-connector", config: MYSQL_TEMPLATE },
  empty: { name: "", config: {} },
};

export default function CreateConnector() {
  const navigate = useNavigate();
  const toast = useToast();
  const [name, setName] = useState(TEMPLATES.mysql.name);
  const [template, setTemplate] = useState("mysql");
  const [configText, setConfigText] = useState(
    JSON.stringify(TEMPLATES.mysql.config, null, 2),
  );
  const [validationMsg, setValidationMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const applyTemplate = (key: string) => {
    setTemplate(key);
    setName(TEMPLATES[key].name);
    setConfigText(JSON.stringify(TEMPLATES[key].config, null, 2));
    setValidationMsg(null);
    setError(null);
  };

  const parseConfig = (): Record<string, string> | null => {
    try {
      return JSON.parse(configText);
    } catch {
      setError("설정 JSON 형식이 올바르지 않습니다.");
      return null;
    }
  };

  const create = async () => {
    setError(null);
    const config = parseConfig();
    if (!config) return;
    if (!name.trim()) {
      setError("커넥터 이름을 입력하세요.");
      return;
    }
    try {
      await api.createConnector(name.trim(), config);
      toast(`${name} 생성됨`, "success");
      navigate(`/connectors/${encodeURIComponent(name.trim())}`);
    } catch (e) {
      if (e instanceof ApiError) {
        setError(e.detail ?? e.message);
      } else {
        setError(e instanceof Error ? e.message : String(e));
      }
    }
  };

  return (
    <Box>
      <Typography variant="h5" gutterBottom>
        Create connector
      </Typography>

      <Card>
        <CardContent>
          <Stack spacing={2}>
            <TextField
              select
              label="Template"
              value={template}
              onChange={(e) => applyTemplate(e.target.value)}
              sx={{ maxWidth: 320 }}
            >
              <MenuItem value="mysql">Debezium MySQL (demo)</MenuItem>
              <MenuItem value="empty">Empty</MenuItem>
            </TextField>

            <TextField
              label="Connector name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              sx={{ maxWidth: 480 }}
            />

            <TextField
              label="Configuration (JSON)"
              multiline
              minRows={16}
              value={configText}
              onChange={(e) => setConfigText(e.target.value)}
              slotProps={{ htmlInput: { style: { fontFamily: "monospace", fontSize: 13 } } }}
            />

            {validationMsg && <Alert severity="info">{validationMsg}</Alert>}
            {error && (
              <Alert severity="error" sx={{ whiteSpace: "pre-wrap" }}>
                {error}
              </Alert>
            )}

            <Stack direction="row" spacing={1}>
              <Button variant="contained" startIcon={<SaveIcon />} onClick={create}>
                Create
              </Button>
              <Button variant="text" onClick={() => navigate("/connectors")}>
                Cancel
              </Button>
            </Stack>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
}
