import { Chip, ChipProps } from "@mui/material";

const COLORS: Record<string, ChipProps["color"]> = {
  RUNNING: "success",
  PAUSED: "warning",
  FAILED: "error",
  UNASSIGNED: "default",
  RESTARTING: "info",
};

// StatusChip renders a connector/task state with a consistent color mapping.
export function StatusChip({ state }: { state: string }) {
  return (
    <Chip
      label={state || "UNKNOWN"}
      color={COLORS[state] ?? "default"}
      size="small"
      variant={state === "RUNNING" ? "filled" : "outlined"}
    />
  );
}
