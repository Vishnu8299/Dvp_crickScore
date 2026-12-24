import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { Layout } from './components/Layout';
import { RequireAllowedScorer } from './components/RequireAllowedScorer';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { AdminPage } from './pages/AdminPage';
import { LivePage } from './pages/LivePage';
import { MatchSummaryPage } from './pages/MatchSummaryPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { OverlayPage } from './pages/OverlayPage';
import { PlayerDetailPage } from './pages/PlayerDetailPage';
import { SchedulePage } from './pages/SchedulePage';
import { ScorerPage } from './pages/ScorerPage';
import { TeamDetailPage } from './pages/TeamDetailPage';
import { TeamsPage } from './pages/TeamsPage';
import { TournamentPage } from './pages/TournamentPage';

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <Routes>
                <Route element={<Layout />}>
                  <Route path="/" element={<LivePage />} />
                  <Route path="/schedule" element={<SchedulePage />} />
                  <Route path="/tournament" element={<TournamentPage />} />
                  <Route
                    path="/tournament/:seasonId"
                    element={<TournamentPage />}
                  />
                  <Route
                    path="/points"
                    element={<Navigate to="/tournament" replace />}
                  />
                  <Route path="/teams" element={<TeamsPage />} />
                  <Route path="/teams/:teamId" element={<TeamDetailPage />} />
                  <Route path="/players/:playerId" element={<PlayerDetailPage />} />
                  <Route path="/matches/:matchId" element={<MatchSummaryPage />} />
                  <Route
                    path="/scorer"
                    element={
                      <RequireAllowedScorer title="Scorer">
                        <ScorerPage />
                      </RequireAllowedScorer>
                    }
                  />
                  <Route
                    path="/admin"
                    element={
                      <RequireAllowedScorer title="Admin">
                        <AdminPage />
                      </RequireAllowedScorer>
                    }
                  />
                  <Route path="*" element={<NotFoundPage />} />
                </Route>
                <Route path="/overlay" element={<OverlayPage />} />
                <Route path="/overlay/:matchId" element={<OverlayPage />} />
              </Routes>
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}

export default App;
