import React from 'react';
import { Loader2, ShieldCheck } from 'lucide-react';
import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { InventoryProvider, useInventory } from './context/InventoryContext';
import { AddProductPage } from './pages/AddProductPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { CalendarPage } from './pages/CalendarPage';
import { DashboardPage } from './pages/DashboardPage';
import { InsightsPage } from './pages/InsightsPage';
import { InventoryPage } from './pages/InventoryPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { PosPortalPage } from './pages/PosPortalPage';
import { ProductDetailsPage } from './pages/ProductDetailsPage';
import { ScanProductPage } from './pages/ScanProductPage';
import { SettingsPage } from './pages/SettingsPage';

const ActiveRouteView: React.FC = () => {
  const { currentPage, user, dataLoading } = useInventory();

  if (currentPage === 'landing') {
    return <LandingPage />;
  }

  if (currentPage === 'login') {
    return <LoginPage />;
  }

  if (user && dataLoading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center gap-3 text-[#47564D]">
        <Loader2 className="w-6 h-6 animate-spin text-[#14452F]" aria-hidden="true" />
        <p className="text-sm">Syncing your EXPIRY TRACKER inventory...</p>
      </div>
    );
  }

  switch (currentPage) {
    case 'dashboard':
      return <DashboardPage />;
    case 'inventory':
      return <InventoryPage />;
    case 'scan':
      return <ScanProductPage />;
    case 'add':
      return <AddProductPage />;
    case 'details':
      return <ProductDetailsPage />;
    case 'calendar':
      return <CalendarPage />;
    case 'notifications':
      return <NotificationsPage />;
    case 'insights':
      return <InsightsPage />;
    case 'analytics':
      return <AnalyticsPage />;
    case 'pos':
      return <PosPortalPage />;
    case 'settings':
      return <SettingsPage />;
    default:
      return <DashboardPage />;
  }
};

export default function App() {
  return (
    <ErrorBoundary>
      <InventoryProvider>
        <AppShell>
          <ActiveRouteView />
        </AppShell>
      </InventoryProvider>
    </ErrorBoundary>
  );
}
