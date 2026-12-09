import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import MainLayout from "./layouts/MainLayout";
import AddBuyerPage from "./pages/AddBuyerPage";
import BuyerDetailsPage from "./pages/BuyerDetailsPage";
import BuyersPage from "./pages/BuyersPage";
import DashboardPage from "./pages/DashboardPage";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<MainLayout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/buyers" element={<BuyersPage />} />
          <Route path="/buyers/new" element={<AddBuyerPage />} />
          <Route path="/buyers/:buyerId" element={<BuyerDetailsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
