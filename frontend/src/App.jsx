import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./hooks/useAuth";
import { MissionProvider } from "./hooks/useMissionData";
import { AppLayout } from "./layouts/AppLayout";
import { LoadingSpinner } from "./components/ui/LoadingSpinner";
import { LoginPage } from "./pages/LoginPage";
import { CockpitPage } from "./pages/CockpitPage";
import { ControlCenterPage } from "./pages/ControlCenterPage";
import { NavigationPage } from "./pages/NavigationPage";
import { HealthPage } from "./pages/HealthPage";
import { ResourcesPage } from "./pages/ResourcesPage";
import { TasksPage } from "./pages/TasksPage";
import { SortiesPage } from "./pages/SortiesPage";
import { RobotsPage } from "./pages/RobotsPage";
import { SecurityPage } from "./pages/SecurityPage";
import { ExploreAiPage } from "./pages/ExploreAiPage";
import { CrisisSimulatorPage } from "./pages/CrisisSimulatorPage";

function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) {
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center" }}>
        <LoadingSpinner label="Vérification de la session…" />
      </div>
    );
  }
  return isAuthenticated ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <MissionProvider>
              <AppLayout />
            </MissionProvider>
          </ProtectedRoute>
        }
      >
        <Route index element={<CockpitPage />} />
        <Route path="control-center" element={<ControlCenterPage />} />
        <Route path="navigation" element={<NavigationPage />} />
        <Route path="health" element={<HealthPage />} />
        <Route path="resources" element={<ResourcesPage />} />
        <Route path="tasks" element={<TasksPage />} />
        <Route path="sorties" element={<SortiesPage />} />
        <Route path="robots" element={<RobotsPage />} />
        <Route path="security" element={<SecurityPage />} />
        <Route path="ai" element={<ExploreAiPage />} />
        <Route path="crisis" element={<CrisisSimulatorPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
