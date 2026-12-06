import React, { useEffect, useState } from 'react';
import {
  Bell,
  Building2,
  Check,
  Database,
  LogOut,
  Menu,
  Moon,
  RefreshCw,
  Sun,
  UserCheck,
  X,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { DemoAccountKey, useAuth } from '../context/AuthContext';
import { useQueueData } from '../context/QueueDataContext';
import { useTheme } from '../context/ThemeContext';

export interface SidebarNavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

interface DashboardLayoutProps {
  title: string;
  subtitle: string;
  navItems: SidebarNavItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  showOrgBranchSelector?: boolean;
  onExitToHome: () => void;
  children: React.ReactNode;
}

export function DashboardLayout({
  title,
  subtitle,
  navItems,
  activeTab,
  onSelectTab,
  showOrgBranchSelector = false,
  onExitToHome,
  children,
}: DashboardLayoutProps) {
  const { user, signInDemo, signOut } = useAuth();
  const {
    dataMode,
    organizations,
    branches,
    activeOrgId,
    setActiveOrgId,
    notifications,
    markAllNotificationsRead,
    resetDemoSandbox,
    actionError,
    clearActionError,
  } = useQueueData();
  const { theme, toggleTheme } = useTheme();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [clockText, setClockText] = useState(() =>
    new Date().toLocaleString([], {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  );

  useEffect(() => {
    const timer = setInterval(() => {
      setClockText(
        new Date().toLocaleString([], {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      );
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const userNotifications = notifications.filter(
    (n) => !user || n.userId === user.uid || dataMode === 'demo_sandbox'
  );
  const unreadCount = userNotifications.filter((n) => !n.read).length;
  const orgBranches = branches.filter((b) => b.orgId === activeOrgId);
  const [selectedBranchId, setSelectedBranchId] = useState<string>('');

  useEffect(() => {
    if (orgBranches.length > 0 && !orgBranches.some((b) => b.id === selectedBranchId)) {
      setSelectedBranchId(orgBranches[0].id);
    }
  }, [orgBranches, selectedBranchId]);

  const handleSwitchDemoRole = (roleKey: DemoAccountKey) => {
    signInDemo(roleKey);
  };

  return (
    <div className="min-h-screen flex bg-[#F5F7FA] dark:bg-[#0B1220] text-[#0F172A] dark:text-[#F4F8FC]">
      {/* Desktop Sidebar (Deep Navy #101B2A across both themes per Reference Image 1 & 2) */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#101B2A] border-r border-[#26394D] text-[#F4F8FC] z-30">
        <div className="h-16 px-5 flex items-center justify-between border-b border-[#26394D]">
          <button type="button" onClick={onExitToHome} className="text-left focus:outline-none">
            <BrandLogo lightText size="sm" />
          </button>
        </div>

        <div className="px-4 py-3 border-b border-[#26394D]/80">
          <div className="text-[11px] font-medium text-[#9BAEC2] flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5 text-[#00C9E8]" />
            <span>{dataMode === 'supabase' ? 'Live Supabase Postgres' : 'Demo Sandbox Mode'}</span>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#192638] text-[#00C9E8] border border-[#26394D]'
                    : 'text-[#9BAEC2] hover:text-[#F4F8FC] hover:bg-[#192638]/50 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="font-mono-tabular text-xs font-semibold text-[#36D6B0] ml-2">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#26394D] space-y-3">
          {user?.authMode === 'demo' && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-[#9BAEC2] flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-[#36D6B0]" />
                <span>Demo Role Switcher</span>
              </div>
              <select
                aria-label="Switch demo role"
                value={user.role}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === 'customer') handleSwitchDemoRole('customer');
                  else if (val === 'org_admin') handleSwitchDemoRole('org_admin');
                  else if (val === 'staff') handleSwitchDemoRole('staff');
                  else handleSwitchDemoRole('platform_admin');
                }}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-[#26394D] text-xs text-[#F4F8FC]"
              >
                <option value="customer">Customer View</option>
                <option value="org_admin">Org Admin Console</option>
                <option value="staff">Staff Counter</option>
                <option value="platform_admin">Platform Admin</option>
              </select>
            </div>
          )}

          <button
            type="button"
            onClick={async () => {
              await signOut();
              onExitToHome();
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#9BAEC2] hover:text-[#F4F8FC] hover:bg-[#192638] transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-[#101B2A] border-r border-[#26394D] text-[#F4F8FC] flex flex-col z-10">
            <div className="h-16 px-4 flex items-center justify-between border-b border-[#26394D]">
              <BrandLogo lightText size="sm" />
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setMobileNavOpen(false)}
                className="p-1.5 rounded-lg text-[#9BAEC2]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium ${
                      active
                        ? 'bg-[#192638] text-[#00C9E8] border border-[#26394D]'
                        : 'text-[#9BAEC2] hover:text-[#F4F8FC]'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </span>
                    {typeof item.badge === 'number' && item.badge > 0 && (
                      <span className="font-mono-tabular text-xs text-[#36D6B0]">{item.badge}</span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-[#26394D] space-y-3">
              {user?.authMode === 'demo' && (
                <select
                  aria-label="Switch demo role mobile"
                  value={user.role}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === 'customer') handleSwitchDemoRole('customer');
                    else if (val === 'org_admin') handleSwitchDemoRole('org_admin');
                    else if (val === 'staff') handleSwitchDemoRole('staff');
                    else handleSwitchDemoRole('platform_admin');
                    setMobileNavOpen(false);
                  }}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#0B1220] border border-[#26394D] text-xs text-[#F4F8FC]"
                >
                  <option value="customer">Customer View</option>
                  <option value="org_admin">Org Admin Console</option>
                  <option value="staff">Staff Counter</option>
                  <option value="platform_admin">Platform Admin</option>
                </select>
              )}
              <button
                type="button"
                onClick={async () => {
                  await signOut();
                  onExitToHome();
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-[#9BAEC2] hover:text-[#F4F8FC]"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 h-16 bg-white/95 dark:bg-[#111C2D]/95 backdrop-blur-md border-b border-[#DCE4EE] dark:border-[#26394D] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open sidebar"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-[#DCE4EE] dark:border-[#26394D] text-[#475569] dark:text-[#9BAEC2]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-semibold truncate">
                {title}
              </h1>
              <p className="text-xs text-[#475569] dark:text-[#9BAEC2] truncate hidden sm:block">
                {subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {showOrgBranchSelector && organizations.length > 0 && (
              <div className="hidden xl:flex items-center gap-2">
                <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#EDF1F7] dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D]">
                  <Building2 className="w-3.5 h-3.5 text-[#007BFF] dark:text-[#00C9E8]" />
                  <select
                    aria-label="Select organization"
                    value={activeOrgId}
                    onChange={(e) => setActiveOrgId(e.target.value)}
                    className="bg-transparent text-xs font-medium focus:outline-none max-w-[170px]"
                  >
                    {organizations.map((org) => (
                      <option key={org.id} value={org.id} className="bg-[#111C2D] text-[#F4F8FC]">
                        {org.name}
                      </option>
                    ))}
                  </select>
                </div>
                {orgBranches.length > 0 && (
                  <select
                    aria-label="Select branch"
                    value={selectedBranchId}
                    onChange={(e) => setSelectedBranchId(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#EDF1F7] dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] text-xs font-medium focus:outline-none max-w-[150px]"
                  >
                    {orgBranches.map((br) => (
                      <option key={br.id} value={br.id} className="bg-[#111C2D] text-[#F4F8FC]">
                        {br.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            <span className="hidden md:inline-block font-mono-tabular text-xs text-[#475569] dark:text-[#9BAEC2] whitespace-nowrap">
              {clockText}
            </span>

            {dataMode === 'demo_sandbox' && (
              <button
                type="button"
                title="Reset Demo Sandbox"
                onClick={resetDemoSandbox}
                className="p-2 rounded-lg border border-[#DCE4EE] dark:border-[#26394D] hover:border-[#00C9E8]/60 text-[#475569] dark:text-[#9BAEC2] hover:text-[#00C9E8] transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              aria-label="Toggle color theme"
              onClick={toggleTheme}
              className="p-2 rounded-lg border border-[#DCE4EE] dark:border-[#26394D] hover:border-[#00C9E8]/60 text-[#475569] dark:text-[#9BAEC2] hover:text-[#00C9E8] transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <div className="relative">
              <button
                type="button"
                aria-label="Notifications"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative p-2 rounded-lg border border-[#DCE4EE] dark:border-[#26394D] hover:border-[#00C9E8]/60 text-[#475569] dark:text-[#9BAEC2] hover:text-[#00C9E8] transition-colors"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#007BFF] text-white text-[10px] font-bold flex items-center justify-center font-mono-tabular">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] shadow-xl p-4 z-40">
                  <div className="flex items-center justify-between pb-2.5 border-b border-[#DCE4EE] dark:border-[#26394D]">
                    <span className="text-sm font-semibold">Notifications</span>
                    <button
                      type="button"
                      onClick={() => {
                        markAllNotificationsRead();
                      }}
                      className="inline-flex items-center gap-1 text-xs text-[#007BFF] dark:text-[#00C9E8] hover:underline"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Mark all read</span>
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[#DCE4EE] dark:divide-[#26394D] mt-1">
                    {userNotifications.length === 0 ? (
                      <div className="py-6 text-center text-xs text-[#475569] dark:text-[#9BAEC2]">
                        No notifications yet.
                      </div>
                    ) : (
                      userNotifications.slice(0, 8).map((n) => (
                        <div key={n.id} className="py-2.5 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold">{n.title}</span>
                            {!n.read && (
                              <span className="text-[10px] font-medium text-[#007BFF] dark:text-[#00C9E8]">
                                New
                              </span>
                            )}
                          </div>
                          <p className="text-[#475569] dark:text-[#9BAEC2] mt-0.5 leading-relaxed">
                            {n.message}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-[#DCE4EE] dark:border-[#26394D]">
              <div className="w-8 h-8 rounded-lg bg-[#007BFF]/15 border border-[#007BFF]/30 text-[#007BFF] dark:text-[#00C9E8] font-display font-bold text-xs flex items-center justify-center">
                {user?.displayName?.slice(0, 2).toUpperCase() || 'QL'}
              </div>
              <div className="text-xs leading-tight max-w-[120px]">
                <div className="font-semibold truncate">{user?.displayName || 'Guest'}</div>
                <div className="text-[11px] text-[#475569] dark:text-[#9BAEC2] capitalize truncate">
                  {user?.role.replace('_', ' ') || 'visitor'}
                </div>
              </div>
            </div>
          </div>
        </header>

        {actionError && (
          <div className="mx-4 sm:mx-6 mt-4 rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 flex items-center justify-between gap-3 text-sm text-rose-500 dark:text-rose-300">
            <span>{actionError}</span>
            <button type="button" onClick={clearActionError} className="text-xs underline shrink-0">
              Dismiss
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
