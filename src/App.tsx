import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { processDueRecurringRules } from './db/operations';
import { ensureDatabaseSeeded } from './db/seed';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { BackupPage } from './pages/BackupPage';
import { BudgetsPage } from './pages/BudgetsPage';
import { DashboardPage } from './pages/DashboardPage';
import { ObligationsPage } from './pages/ObligationsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SavingsPage } from './pages/SavingsPage';
import { SettingsPage } from './pages/SettingsPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { useUIStore } from './store/uiStore';

export function App() {
  const [ready, setReady] = useState(false);
  const setOnline = useUIStore((s) => s.setOnline);
  const addToast = useUIStore((s) => s.addToast);

  useEffect(() => {
    let mounted = true;
    (async () => {
      await ensureDatabaseSeeded();
      const generated = await processDueRecurringRules();
      if (mounted) {
        setReady(true);
        if (generated > 0) {
          addToast({
            title: `${generated} recurring transaction(s) recorded`,
            variant: 'success',
          });
        }
      }
    })();

    const handleOnline = () => {
      setOnline(true);
      addToast({ title: 'Back online', variant: 'success' });
    };
    const handleOffline = () => {
      setOnline(false);
      addToast({
        title: "You're offline",
        description: 'All core financial features continue to work.',
        variant: 'warning',
      });
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      mounted = false;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [setOnline, addToast]);

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#090d16] text-slate-600 dark:text-slate-300 text-sm">
        Loading local financial database...
      </div>
    );
  }

  return (
    <BrowserRouter>
      <AppShell>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/transactions" element={<TransactionsPage />} />
          <Route path="/budgets" element={<BudgetsPage />} />
          <Route path="/savings" element={<SavingsPage />} />
          <Route path="/obligations" element={<ObligationsPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/backup" element={<BackupPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </BrowserRouter>
  );
}

export default App;
