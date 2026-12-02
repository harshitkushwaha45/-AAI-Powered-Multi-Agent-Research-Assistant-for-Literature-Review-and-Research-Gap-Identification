import { Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext.jsx";
import Navbar from "./components/Navbar.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import HomePage from "./pages/HomePage.jsx";
import SessionPage from "./pages/SessionPage.jsx";
import AboutPage from "./pages/AboutPage.jsx";
import HelpPage from "./pages/HelpPage.jsx";
import ResultsGuidePage from "./pages/ResultsGuidePage.jsx";
import BacktestPage from "./pages/BacktestPage.jsx";
import AuthPage from "./pages/AuthPage.jsx";

export default function App() {
  return (
    <AuthProvider>
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/register" element={<AuthPage mode="register" />} />
          <Route
            path="/session/:id"
            element={
              <ProtectedRoute>
                <SessionPage />
              </ProtectedRoute>
            }
          />
          <Route path="/backtest" element={<BacktestPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/guide" element={<ResultsGuidePage />} />
          <Route path="/help" element={<HelpPage />} />
        </Routes>
      </div>
    </AuthProvider>
  );
}
