import { Route, Routes } from "react-router-dom";
import Layout from "./layout/Layout";
import { ToastProvider } from "./components/Toast";
import Dashboard from "./pages/Dashboard";
import Connectors from "./pages/Connectors";
import ConnectorDetail from "./pages/ConnectorDetail";
import CreateConnector from "./pages/CreateConnector";

export default function App() {
  return (
    <ToastProvider>
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/connectors" element={<Connectors />} />
          <Route path="/connectors/new" element={<CreateConnector />} />
          <Route path="/connectors/:name" element={<ConnectorDetail />} />
        </Routes>
      </Layout>
    </ToastProvider>
  );
}
