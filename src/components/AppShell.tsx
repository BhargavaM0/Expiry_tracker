import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Home,
  LayoutDashboard,
  Mail,
  Menu,
  Package,
  Phone,
  PlusCircle,
  ScanLine,
  Settings,
  ShieldCheck,
  Sparkles,
  Store,
  UserCheck,
  X,
  AlertCircle,
  Info,
  LogIn,
  LogOut,
  RotateCcw,
  Search,
} from 'lucide-react';
import { useInventory, type ToastMessage } from '../context/InventoryContext';
import { CommandPaletteModal } from './CommandPaletteModal';
import { getAuthMethodLabel } from '../utils/authValidation';
import type { AppPage } from '../types/expiryguard';

interface NavItem {
  page: AppPage;
  label: string;
  icon: React.ReactNode;
  badge?: number;
}

const PAGE_TITLES: Record<AppPage, string> = {
  landing: 'Welcome',
  login: 'Sign In',
  dashboard: 'Dashboard',
  inventory: 'My Inventory',
  scan: 'Scan Product',
  add: 'Add Product',
  details: 'Product Details',
  calendar: 'Expiry Calendar',
  notifications: 'Notifications',
  insights: 'AI Insights',
  analytics: 'Waste Analytics',
  pos: 'Retailer POS Portal',
  settings: 'Settings',
};

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    currentPage,
    navigate,
    metrics,
    authSession,
    isAuthenticated,
    signOutUser,
    resetDemoData,
    toasts,
    dismissToast,
    commandPaletteOpen,
    openCommandPalette,
    closeCommandPalette,
  } = useInventory();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleCommandKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        if (currentPage === 'landing' || currentPage === 'login') return;
        e.preventDefault();
        if (commandPaletteOpen) {
          closeCommandPalette();
        } else {
          openCommandPalette();
        }
      }
    };
    window.addEventListener('keydown', handleCommandKey);
    return () => window.removeEventListener('keydown', handleCommandKey);
  }, [closeCommandPalette, commandPaletteOpen, currentPage, openCommandPalette]);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileMenuOpen(false);
    };
    window.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [profileMenuOpen]);

  const navGroups: Array<{ title: string; items: NavItem[] }> = [
    {
      title: 'Workspace',
      items: [
        { page: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
        { page: 'inventory', label: 'My Inventory', icon: <Package className="w-4 h-4" /> },
        { page: 'calendar', label: 'Expiry Calendar', icon: <CalendarDays className="w-4 h-4" /> },
      ],
    },
    {
      title: 'Capture & Sync',
      items: [
        { page: 'scan', label: 'Scan Product', icon: <ScanLine className="w-4 h-4" /> },
        { page: 'add', label: 'Add Product', icon: <PlusCircle className="w-4 h-4" /> },
        { page: 'pos', label: 'Retailer POS Portal', icon: <Store className="w-4 h-4" /> },
      ],
    },
    {
      title: 'Alerts & Intelligence',
      items: [
        {
          page: 'notifications',
          label: 'Notifications',
          icon: <Bell className="w-4 h-4" />,
          badge: metrics.pendingNotificationsCount,
        },
        { page: 'insights', label: 'AI Insights', icon: <Sparkles className="w-4 h-4" /> },
        { page: 'analytics', label: 'Waste Analytics', icon: <BarChart3 className="w-4 h-4" /> },
      ],
    },
    {
      title: 'Preferences',
      items: [
        { page: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
        { page: 'landing', label: 'Landing Page', icon: <Home className="w-4 h-4" /> },
      ],
    },
  ];

  const handleNav = (page: AppPage) => {
    navigate(page);
    setMobileMenuOpen(false);
    setProfileMenuOpen(false);
  };

  const methodBadgeText = getAuthMethodLabel(authSession.method);
  const MethodIcon =
    authSession.method === 'email'
      ? Mail
      : authSession.method === 'phone'
        ? Phone
        : authSession.method === 'google'
          ? UserCheck
          : ShieldCheck;

  if (currentPage === 'landing' || currentPage === 'login') {
    return (
      <div className="min-h-screen bg-[#F6F8F6] text-[#18221D]">
        <div key={currentPage} className="saas-panel-enter">
          {children}
        </div>
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F8F6] text-[#18221D] flex">
      {/* Desktop Sidebar */}
      <aside
        aria-label="Primary navigation"
        className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-[#E2E8E3] z-30"
      >
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-[#E2E8E3]">
          <button
            type="button"
            onClick={() => handleNav('landing')}
            className="flex items-center gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-[#14452F] rounded-lg"
          >
            <span className="w-8 h-8 rounded-lg bg-[#14452F] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </span>
            <span className="font-display text-base font-bold tracking-tight text-[#14452F] whitespace-nowrap">
              EXPIRY TRACKER
            </span>
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          {navGroups.map((group) => (
            <div key={group.title}>
              <div className="px-3 mb-2 text-[11px] font-semibold tracking-wider uppercase text-[#5C6B62]">
                {group.title}
              </div>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active =
                    currentPage === item.page ||
                    (item.page === 'inventory' && currentPage === 'details');
                  return (
                    <li key={item.page}>
                      <button
                        type="button"
                        onClick={() => handleNav(item.page)}
                        aria-current={active ? 'page' : undefined}
                        className={`saas-nav-item w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium ${
                          active
                            ? 'bg-[#14452F] text-white'
                            : 'text-[#314038] hover:bg-[#EEF3EF] hover:text-[#14452F]'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 whitespace-nowrap">
                          {item.icon}
                          <span>{item.label}</span>
                        </span>
                        {typeof item.badge === 'number' && item.badge > 0 && (
                          <span
                            className={`tabular-nums text-xs font-semibold px-1.5 py-0.5 rounded-md ${
                              active ? 'bg-white/20 text-white' : 'bg-orange-100 text-orange-800'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="p-4 border-t border-[#E2E8E3] space-y-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            {authSession.photoURL ? (
              <img
                src={authSession.photoURL}
                alt={authSession.displayName}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover border border-[#DCE4DE] shrink-0"
              />
            ) : (
              <div
                className={`w-8 h-8 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                  isAuthenticated ? 'bg-[#14452F] text-white' : 'bg-[#EEF3EF] text-[#14452F]'
                }`}
              >
                {authSession.displayName.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-[#18221D] truncate">
                  {authSession.displayName}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-[#EEF3EF] text-[#14452F] text-[10px] font-semibold shrink-0">
                  {methodBadgeText}
                </span>
              </div>
              <div className="text-[11px] text-[#5C6B62] truncate">
                {authSession.identifier}
              </div>
            </div>
          </div>

          {isAuthenticated ? (
            <button
              type="button"
              onClick={signOutUser}
              className="saas-btn w-full px-3 py-1.5 rounded-lg border border-[#DCE4DE] text-xs font-medium text-[#47564D] hover:bg-[#F3F6F4] hover:text-[#18221D] inline-flex items-center justify-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign Out / Switch Account</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleNav('login')}
              className="saas-btn w-full px-3 py-1.5 rounded-lg border border-[#DCE4DE] text-xs font-medium text-[#14452F] hover:bg-[#EEF3EF] inline-flex items-center justify-center gap-1.5"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign In / Switch Account</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Desktop Top Header */}
        <header className="hidden lg:flex h-16 sticky top-0 z-20 bg-white/95 backdrop-blur-sm border-b border-[#E2E8E3] px-8 items-center justify-between gap-6">
          <div className="flex items-center gap-2 text-sm text-[#5C6B62]">
            <span>EXPIRY TRACKER</span>
            <span aria-hidden="true">/</span>
            <span className="font-semibold text-[#18221D]">{PAGE_TITLES[currentPage]}</span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={openCommandPalette}
              aria-label="Open quick search and command bar"
              className="saas-btn min-h-[40px] px-3 rounded-lg border border-[#DCE4DE] bg-[#F9FBF9] text-[#47564D] hover:bg-[#EEF3EF] hover:text-[#14452F] flex items-center gap-2 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 text-[#14452F]" aria-hidden="true" />
              <span>Quick Search...</span>
              <kbd className="px-1.5 py-0.5 rounded bg-white border border-[#DCE4DE] text-[10px] font-mono text-[#5C6B62]">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={resetDemoData}
              className="saas-btn min-h-[40px] px-3 rounded-lg border border-[#DCE4DE] text-[#47564D] hover:bg-[#F3F6F4] hover:text-[#18221D] flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0"
              title="Restore sample inventory items and reminders"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset Demo Data</span>
            </button>

            <button
              type="button"
              onClick={() => handleNav('notifications')}
              aria-label={`Notifications (${metrics.pendingNotificationsCount} pending)`}
              className="saas-btn relative min-h-[40px] min-w-[40px] px-3 rounded-lg border border-[#DCE4DE] text-[#28362E] hover:bg-[#F3F6F4] flex items-center gap-2 text-sm font-medium whitespace-nowrap shrink-0"
            >
              <Bell className="w-4 h-4" aria-hidden="true" />
              <span>Alerts</span>
              {metrics.pendingNotificationsCount > 0 && (
                <span className="tabular-nums text-xs font-semibold text-orange-700">
                  ({metrics.pendingNotificationsCount})
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleNav('scan')}
              className="saas-btn min-h-[40px] px-4 py-2 rounded-lg bg-[#14452F] text-white hover:bg-[#0F3524] flex items-center gap-2 text-sm font-medium whitespace-nowrap shrink-0"
            >
              <ScanLine className="w-4 h-4" aria-hidden="true" />
              <span>Scan Product</span>
            </button>

            {/* Top Bar Account / Auth Method Profile Menu */}
            <div className="relative" ref={profileMenuRef}>
              <button
                type="button"
                onClick={() => setProfileMenuOpen((prev) => !prev)}
                aria-haspopup="menu"
                aria-expanded={profileMenuOpen}
                aria-label={`Account menu (${methodBadgeText})`}
                className="saas-btn min-h-[40px] pl-2 pr-2.5 py-1 rounded-lg border border-[#DCE4DE] bg-white hover:bg-[#F3F6F4] flex items-center gap-2 text-xs whitespace-nowrap shrink-0"
              >
                {authSession.photoURL ? (
                  <img
                    src={authSession.photoURL}
                    alt={authSession.displayName}
                    referrerPolicy="no-referrer"
                    className="w-6 h-6 rounded-full object-cover border border-[#DCE4DE]"
                  />
                ) : (
                  <span
                    className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center ${
                      isAuthenticated ? 'bg-[#14452F] text-white' : 'bg-[#EEF3EF] text-[#14452F]'
                    }`}
                  >
                    {authSession.displayName.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span className="font-semibold text-[#18221D] max-w-[110px] truncate">
                  {isAuthenticated ? authSession.displayName : 'Sign In'}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-[#EEF3EF] text-[#14452F] text-[10px] font-semibold inline-flex items-center gap-1">
                  <MethodIcon className="w-3 h-3" aria-hidden="true" />
                  <span>{methodBadgeText}</span>
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#5C6B62]" aria-hidden="true" />
              </button>

              {profileMenuOpen && (
                <div
                  role="menu"
                  aria-label="Account options"
                  className="saas-dropdown-enter absolute right-0 mt-2 w-64 bg-white border border-[#DCE4DE] rounded-xl shadow-lg p-2 z-40 space-y-1.5"
                >
                  <div className="px-3 py-2 rounded-lg bg-[#F6F8F6] border border-[#E8EDE9]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#18221D] truncate">
                        {authSession.displayName}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-white border border-[#DCE4DE] text-[10px] font-semibold text-[#14452F] shrink-0">
                        {methodBadgeText}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#5C6B62] truncate">
                      {authSession.identifier}
                    </div>
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleNav('login')}
                    className="saas-btn w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-[#18221D] hover:bg-[#EEF3EF] flex items-center gap-2"
                  >
                    <LogIn className="w-3.5 h-3.5 text-[#14452F]" aria-hidden="true" />
                    <span>{isAuthenticated ? 'Switch Account / Method' : 'Sign In (Google, Email, Phone)'}</span>
                  </button>

                  {isAuthenticated && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        void signOutUser();
                      }}
                      className="saas-btn w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-[#47564D] hover:bg-[#F3F6F4] hover:text-[#18221D] flex items-center gap-2"
                    >
                      <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Sign Out / Switch Account</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Mobile Compact Top Header (<=56px) */}
        <header className="lg:hidden h-14 sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E2E8E3] px-4 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-lg text-[#18221D] hover:bg-[#EEF3EF]"
          >
            <Menu className="w-5 h-5" aria-hidden="true" />
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <span className="w-6 h-6 rounded-md bg-[#14452F] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
            <span className="font-display text-base font-semibold text-[#18221D] truncate">
              {PAGE_TITLES[currentPage]}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={openCommandPalette}
              aria-label="Open quick search"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#18221D] hover:bg-[#EEF3EF]"
            >
              <Search className="w-5 h-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => handleNav('notifications')}
              aria-label={`Open notifications (${metrics.pendingNotificationsCount} pending)`}
              className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-lg text-[#18221D] hover:bg-[#EEF3EF] relative"
            >
              <Bell className="w-5 h-5" aria-hidden="true" />
              {metrics.pendingNotificationsCount > 0 && (
                <span className="absolute top-2 right-2 min-w-[16px] h-4 px-1 rounded-full bg-orange-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {metrics.pendingNotificationsCount}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Mobile Slide-Out Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <div
              className="fixed inset-0 bg-black/40 backdrop-blur-xs"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <div className="saas-drawer-enter relative w-72 max-w-[82vw] bg-white h-full shadow-xl flex flex-col z-10">
              <div className="h-14 px-4 border-b border-[#E2E8E3] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-[#14452F] text-white flex items-center justify-center">
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="font-display font-bold text-[#14452F] text-sm">EXPIRY TRACKER</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="saas-btn min-h-[44px] min-w-[44px] flex items-center justify-center text-[#5C6B62]"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
              <nav className="flex-1 overflow-y-auto p-3 space-y-5">
                {navGroups.map((group) => (
                  <div key={group.title}>
                    <div className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#5C6B62]">
                      {group.title}
                    </div>
                    <ul className="space-y-0.5">
                      {group.items.map((item) => {
                        const active = currentPage === item.page;
                        return (
                          <li key={item.page}>
                            <button
                              type="button"
                              onClick={() => handleNav(item.page)}
                              className={`saas-nav-item w-full min-h-[44px] flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium ${
                                active
                                  ? 'bg-[#14452F] text-white'
                                  : 'text-[#314038] hover:bg-[#EEF3EF]'
                              }`}
                            >
                              <span className="flex items-center gap-2.5">
                                {item.icon}
                                <span>{item.label}</span>
                              </span>
                              {typeof item.badge === 'number' && item.badge > 0 && (
                                <span className="tabular-nums text-xs font-semibold px-1.5 py-0.5 rounded bg-orange-100 text-orange-800">
                                  {item.badge}
                                </span>
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </nav>
              <div className="p-3 border-t border-[#E2E8E3] space-y-2">
                <div className="px-2 py-1.5 rounded-lg bg-[#F6F8F6] text-xs flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#18221D] truncate">{authSession.displayName}</span>
                  <span className="px-1.5 py-0.5 rounded bg-white border border-[#DCE4DE] text-[10px] font-semibold text-[#14452F] shrink-0">
                    {methodBadgeText}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    resetDemoData();
                  }}
                  className="saas-btn w-full min-h-[42px] px-3 rounded-lg border border-[#DCE4DE] text-xs font-semibold text-[#47564D] hover:bg-[#F3F6F4] inline-flex items-center justify-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>Reset Demo Data</span>
                </button>
                {isAuthenticated ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      void signOutUser();
                    }}
                    className="saas-btn w-full min-h-[42px] px-3 rounded-lg border border-[#DCE4DE] text-xs font-semibold text-[#47564D] hover:bg-[#F3F6F4] inline-flex items-center justify-center gap-2"
                  >
                    <LogOut className="w-4 h-4" aria-hidden="true" />
                    <span>Sign Out / Switch Account</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleNav('login')}
                    className="saas-btn w-full min-h-[42px] px-3 rounded-lg border border-[#14452F] text-xs font-semibold text-[#14452F] hover:bg-[#EEF3EF] inline-flex items-center justify-center gap-2"
                  >
                    <LogIn className="w-4 h-4" aria-hidden="true" />
                    <span>Sign In / Switch Account</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Main Viewport */}
        <main className="flex-1 px-4 py-5 pb-24 lg:px-8 lg:py-8 lg:pb-12 max-w-7xl w-full mx-auto">
          <div key={currentPage} className="saas-panel-enter">
            {children}
          </div>
        </main>

        {/* Mobile Fixed Bottom Tab Bar (64px) */}
        <nav
          aria-label="Mobile quick navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E2E8E3] grid grid-cols-5 h-16"
        >
          {[
            { page: 'dashboard' as AppPage, label: 'Home', icon: <LayoutDashboard className="w-5 h-5" /> },
            { page: 'inventory' as AppPage, label: 'Inventory', icon: <Package className="w-5 h-5" /> },
            { page: 'scan' as AppPage, label: 'Scan', icon: <ScanLine className="w-5 h-5" /> },
            { page: 'calendar' as AppPage, label: 'Calendar', icon: <CalendarDays className="w-5 h-5" /> },
            { page: 'notifications' as AppPage, label: 'Alerts', icon: <Bell className="w-5 h-5" /> },
          ].map((tab) => {
            const active = currentPage === tab.page;
            return (
              <button
                key={tab.page}
                type="button"
                onClick={() => handleNav(tab.page)}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] relative ${
                  active ? 'text-[#14452F] font-semibold' : 'text-[#5C6B62]'
                }`}
              >
                {tab.icon}
                <span className="text-[10px] tracking-tight">{tab.label}</span>
                {tab.page === 'notifications' && metrics.pendingNotificationsCount > 0 && (
                  <span className="absolute top-1.5 right-3 min-w-[15px] h-[15px] px-1 rounded-full bg-orange-600 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                    {metrics.pendingNotificationsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <CommandPaletteModal />
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};

const ToastStack: React.FC<{
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-20 lg:bottom-6 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)]"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto saas-toast-enter relative overflow-hidden flex items-start gap-2.5 px-4 py-3 rounded-xl border shadow-lg bg-white text-sm ${
            t.type === 'error'
              ? 'border-red-200 text-red-900'
              : t.celebrate
                ? 'border-emerald-300 bg-gradient-to-r from-white to-emerald-50/60 text-emerald-950'
                : t.type === 'success'
                  ? 'border-emerald-200 text-emerald-950'
                  : 'border-[#DCE4DE] text-[#18221D]'
          }`}
        >
          {t.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
          ) : t.celebrate ? (
            <span className="relative inline-flex items-center justify-center shrink-0 mt-0.5">
              <span
                className="eg-celebrate-ring absolute inset-0 rounded-full bg-emerald-400/35"
                aria-hidden="true"
              />
              <CheckCircle2
                className="eg-celebrate-check relative w-4 h-4 text-[#16A34A]"
                aria-hidden="true"
              />
            </span>
          ) : t.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <Info className="w-4 h-4 text-[#14452F] shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <div className="flex-1 leading-snug">
            {t.celebrate && (
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#14452F] mb-0.5 inline-flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-[#228B5D]" aria-hidden="true" />
                <span>Waste Avoided</span>
              </div>
            )}
            <div>{t.text}</div>
          </div>
          {t.action && (
            <button
              type="button"
              onClick={() => {
                t.action?.onAction();
                onDismiss(t.id);
              }}
              className="saas-btn px-2.5 py-1 rounded-lg bg-[#EEF3EF] border border-[#CFE0D4] text-[#14452F] text-xs font-semibold hover:bg-[#DCE9DF] shrink-0 cursor-pointer"
            >
              {t.action.label}
            </button>
          )}
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            aria-label="Dismiss message"
            className="text-[#5C6B62] hover:text-[#18221D] shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
          <span
            aria-hidden="true"
            className={`eg-toast-progress absolute bottom-0 left-0 right-0 h-0.5 ${
              t.type === 'error'
                ? 'bg-red-500'
                : t.type === 'success'
                  ? 'bg-[#228B5D]'
                  : 'bg-[#14452F]/40'
            }`}
          />
        </div>
      ))}
    </div>
  );
};
