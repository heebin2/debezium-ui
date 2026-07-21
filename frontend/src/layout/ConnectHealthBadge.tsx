import { useEffect, useState } from "react";
import { Chip, Tooltip } from "@mui/material";
import CircleIcon from "@mui/icons-material/Circle";
import { api } from "../api/client";
import type { Health } from "../api/types";

// Polls /api/health and shows whether Kafka Connect is reachable.
export function ConnectHealthBadge() {
  const [health, setHealth] = useState<Health | null>(null);

  useEffect(() => {
    let active = true;
    const load = () =>
      api
        .health()
        .then((h) => active && setHealth(h))
        .catch(() => active && setHealth(null));
    load();
    const id = setInterval(load, 5000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  const reachable = health?.connect.reachable;
  const label = reachable
    ? `Connect ${health?.connect.version ?? ""}`.trim()
    : "Connect offline";
  const color = reachable ? "#66bb6a" : "#ef5350";

  return (
    <Tooltip title={reachable ? "Kafka Connect reachable" : health?.connect.error ?? "Unreachable"}>
      <Chip
        icon={<CircleIcon sx={{ color: `${color} !important`, fontSize: 12 }} />}
        label={label}
        size="small"
        sx={{ color: "#fff", bgcolor: "rgba(255,255,255,0.12)" }}
      />
    </Tooltip>
  );
}
