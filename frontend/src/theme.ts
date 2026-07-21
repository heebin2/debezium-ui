import { createTheme } from "@mui/material/styles";

// Material theme with a Debezium-ish teal/indigo palette, kafka-ui-like density.
export const theme = createTheme({
  palette: {
    mode: "light",
    primary: { main: "#00838f" },
    secondary: { main: "#5c6bc0" },
    background: { default: "#f4f6f8", paper: "#ffffff" },
    success: { main: "#2e7d32" },
    warning: { main: "#ed6c02" },
    error: { main: "#c62828" },
  },
  shape: { borderRadius: 8 },
  typography: {
    fontFamily: "Roboto, system-ui, Arial, sans-serif",
    h5: { fontWeight: 600 },
    h6: { fontWeight: 600 },
  },
  components: {
    MuiAppBar: {
      styleOverrides: {
        root: { backgroundColor: "#0b3c49" },
      },
    },
    MuiCard: {
      defaultProps: { variant: "outlined" },
    },
  },
});
