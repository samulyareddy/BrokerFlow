import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import { AuthProvider } from "./context/AuthContext";
import MainLayout from "./layouts/MainLayout";
import AddBuyerPage from "./pages/AddBuyerPage";
import AssistantPage from "./pages/AssistantPage";
import AuthPage from "./pages/AuthPage";
import BuyerDetailsPage from "./pages/BuyerDetailsPage";
import BuyersPage from "./pages/BuyersPage";
import DashboardPage from "./pages/DashboardPage";
import FollowUpsPage from "./pages/FollowUpsPage";
import PipelinePage from "./pages/PipelinePage";
import VisitDetailsPage from "./pages/VisitDetailsPage";
import VisitsPage from "./pages/VisitsPage";

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/signup" element={<AuthPage mode="signup" />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/assistant" element={<AssistantPage />} />
            <Route element={<MainLayout />}>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/pipeline" element={<PipelinePage />} />
              <Route path="/visits" element={<VisitsPage />} />
              <Route path="/visits/:visitId" element={<VisitDetailsPage />} />
              <Route path="/follow-ups" element={<FollowUpsPage />} />
              <Route path="/buyers" element={<BuyersPage />} />
              <Route path="/buyers/new" element={<AddBuyerPage />} />
              <Route path="/buyers/:buyerId" element={<BuyerDetailsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
