import { useEffect } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { SessionWatcher } from './app/SessionWatcher';
import { AppShell } from './components/AppShell';
import { ToastProvider } from './components/Toast';
import { todayKey } from './domain/date';
import { FocusPage } from './pages/FocusPage';
import { HistoryPage } from './pages/HistoryPage';
import { QuotesPage } from './pages/QuotesPage';
import { RoutinePage } from './pages/RoutinePage';
import { SettingsPage } from './pages/SettingsPage';
import { TodayPage } from './pages/TodayPage';
import { useAppStore } from './store/useAppStore';
import { useCloudStore } from './store/useCloudStore';
import { useQuoteStore } from './store/useQuoteStore';

function AppBootstrap() {
  const ensureTasksForDate = useAppStore((state) => state.ensureTasksForDate);
  const completeExpiredSessions = useAppStore(
    (state) => state.completeExpiredSessions,
  );
  const loadQuote = useQuoteStore((state) => state.loadQuote);
  const initCloud = useCloudStore((state) => state.init);

  useEffect(() => {
    initCloud();
  }, [initCloud]);

  useEffect(() => {
    const sync = () => {
      completeExpiredSessions();
      ensureTasksForDate(todayKey());
    };

    sync();
    void loadQuote();

    const id = window.setInterval(sync, 60_000);
    return () => window.clearInterval(id);
  }, [completeExpiredSessions, ensureTasksForDate, loadQuote]);

  return null;
}

export function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <AppBootstrap />
        <SessionWatcher />
        <AppShell>
          <Routes>
            <Route path="/" element={<TodayPage />} />
            <Route path="/focus" element={<FocusPage />} />
            <Route path="/routine" element={<RoutinePage />} />
            <Route path="/quotes" element={<QuotesPage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<TodayPage />} />
          </Routes>
        </AppShell>
      </BrowserRouter>
    </ToastProvider>
  );
}
