import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ModeProvider } from "./context/ModeContext";
import { ThemeProvider } from "./context/ThemeContext";
import { Navbar } from "./components/layout/Navbar";
import { Footer } from "./components/layout/Footer";
import { HomePage } from "./pages/HomePage";
import { DevicesPage } from "./pages/DevicesPage";
import { DeviceDetailPage } from "./pages/DeviceDetailPage";
import { DiagnosePage } from "./pages/DiagnosePage";
import { DiagnosticCentrePage } from "./pages/DiagnosticCentrePage";
import { GuidesPage } from "./pages/GuidesPage";
import { GuideDetailPage } from "./pages/GuideDetailPage";
import { CostCheckerPage } from "./pages/CostCheckerPage";
import { PartsPage } from "./pages/PartsPage";
import { DashboardPage } from "./pages/DashboardPage";
import { AdminPage } from "./pages/AdminPage";
import { AuthPage } from "./pages/AuthPage";

export function App() {
  return (
    <ThemeProvider>
      <ModeProvider>
        <AuthProvider>
          <BrowserRouter>
            <div className="flex min-h-screen flex-col">
              <Navbar />
              <main className="flex-1">
                <Routes>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/devices" element={<DevicesPage />} />
                  <Route path="/devices/:slug" element={<DeviceDetailPage />} />
                  <Route path="/diagnose" element={<DiagnosePage />} />
                  <Route path="/diagnostic-centre" element={<DiagnosticCentrePage />} />
                  <Route path="/guides" element={<GuidesPage />} />
                  <Route path="/guides/:slug" element={<GuideDetailPage />} />
                  <Route path="/cost-checker" element={<CostCheckerPage />} />
                  <Route path="/parts" element={<PartsPage />} />
                  <Route path="/my-devices" element={<DashboardPage />} />
                  <Route path="/history" element={<DashboardPage />} />
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/admin" element={<AdminPage />} />
                  <Route path="/auth" element={<AuthPage />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </main>
              <Footer />
            </div>
          </BrowserRouter>
        </AuthProvider>
      </ModeProvider>
    </ThemeProvider>
  );
}
export default App;
