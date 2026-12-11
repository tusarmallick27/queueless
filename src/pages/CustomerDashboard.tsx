import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Building2,
  Clock,
  History,
  KeyRound,
  LayoutDashboard,
  MapPin,
  QrCode,
  Search,
  Settings,
  Ticket,
  Trash2,
  User,
  XCircle,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useQueueData } from '../context/QueueDataContext';
import { useTheme } from '../context/ThemeContext';
import { DashboardLayout, SidebarNavItem } from '../layouts/DashboardLayout';
import { OrganizationCategory } from '../types/queueless';

const CATEGORIES: ('All' | OrganizationCategory)[] = [
  'All',
  'Healthcare',
  'Banking',
  'Education',
  'Government',
  'Diagnostics',
  'Hospitality',
];

export function CustomerDashboard({ onExitToHome }: { onExitToHome: () => void }) {
  const { user, updateUserProfile, changePassword } = useAuth();
  const {
    schemaMissing,
    organizations,
    services,
    queues,
    tokens,
    notifications,
    lastUpdated,
    actionBusy,
    joinQueue,
    updateTokenStatus,
    deleteHistoryToken,
    markAllNotificationsRead,
    deleteNotification,
  } = useQueueData();
  const { theme, setTheme } = useTheme();

  const [activeTab, setActiveTab] = useState<string>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | OrganizationCategory>('All');
  const [profileName, setProfileName] = useState(user?.displayName || '');
  const [profilePhone, setProfilePhone] = useState(user?.phone || '');
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSaved, setPasswordSaved] = useState(false);

  useEffect(() => {
    if (user) {
      setProfileName(user.displayName || '');
      setProfilePhone(user.phone || '');
    }
  }, [user?.uid, user?.displayName, user?.phone]);

  const myTokens = useMemo(
    () =>
      tokens
        .filter((t) => !user || t.customerUid === user.uid)
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
    [tokens, user]
  );

  const activeTokens = useMemo(
    () => myTokens.filter((t) => ['Waiting', 'Called', 'Serving'].includes(t.status)),
    [myTokens]
  );

  const historyTokens = useMemo(
    () => myTokens.filter((t) => ['Completed', 'Cancelled', 'Skipped'].includes(t.status)),
    [myTokens]
  );

  const primaryToken = activeTokens[0] || null;
  const primaryQueue = primaryToken
    ? queues.find((q) => q.id === primaryToken.queueId)
    : null;

  const filteredOrgs = useMemo(() => {
    return organizations.filter((org) => {
      const matchCat = categoryFilter === 'All' || org.category === categoryFilter;
      const matchSearch =
        !searchQuery.trim() ||
        org.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        org.category.toLowerCase().includes(searchQuery.toLowerCase());
      const matchCity =
        !cityFilter.trim() ||
        org.city.toLowerCase().includes(cityFilter.toLowerCase()) ||
        org.address.toLowerCase().includes(cityFilter.toLowerCase());
      return matchCat && matchSearch && matchCity;
    });
  }, [organizations, categoryFilter, searchQuery, cityFilter]);

  const unreadNotifs = notifications.filter(
    (n) => (!user || n.userId === user.uid) && !n.read
  ).length;

  const navItems: SidebarNavItem[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'find', label: 'Find Services', icon: Search },
    { id: 'queues', label: 'My Queues', icon: Clock, badge: activeTokens.length },
    { id: 'tokens', label: 'My Tokens', icon: QrCode },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadNotifs },
    { id: 'history', label: 'History', icon: History },
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const handleJoinService = async (orgId: string, serviceId: string) => {
    const created = await joinQueue(orgId, serviceId);
    if (created) {
      setActiveTab('queues');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileSaved(false);
    setProfileBusy(true);
    try {
      await updateUserProfile({ displayName: profileName, phone: profilePhone });
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 2500);
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setProfileBusy(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSaved(false);
    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match.');
      return;
    }
    setPasswordBusy(true);
    try {
      await changePassword(newPassword);
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSaved(true);
      setTimeout(() => setPasswordSaved(false), 3000);
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setPasswordBusy(false);
    }
  };

  return (
    <DashboardLayout
      title="Customer Portal"
      subtitle="Join digital queues, generate QR passes, and track your live turn."
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      onExitToHome={onExitToHome}
    >
      {!schemaMissing && organizations.length === 0 && (
        <div className="mb-6 rounded-2xl bg-white dark:bg-[#192638] border border-[#00C9E8]/40 p-6">
          <h2 className="font-display text-base font-semibold">
            No service organizations are available yet
          </h2>
          <p className="text-xs text-[#475569] dark:text-[#9BAEC2] mt-1">
            Register an Organization Admin account to publish active branches and service queues, or check back shortly.
          </p>
        </div>
      )}

      {/* OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-5">
              <div className="text-xs text-[#475569] dark:text-[#9BAEC2]">Active Queues</div>
              <div className="font-mono-tabular text-2xl font-bold mt-2 text-[#007BFF] dark:text-[#00C9E8]">
                {activeTokens.length}
              </div>
              <div className="text-xs text-[#475569] dark:text-[#9BAEC2] mt-1">
                Live digital passes
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-5">
              <div className="text-xs text-[#475569] dark:text-[#9BAEC2]">Current Token</div>
              <div className="font-mono-tabular text-2xl font-bold mt-2">
                {primaryToken ? primaryToken.tokenCode : 'None'}
              </div>
              <div className="text-xs text-[#475569] dark:text-[#9BAEC2] mt-1 truncate">
                {primaryToken ? primaryToken.serviceName : 'Join a service queue'}
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-5">
              <div className="text-xs text-[#475569] dark:text-[#9BAEC2]">Queue Position</div>
              <div className="font-mono-tabular text-2xl font-bold mt-2 text-[#17A2A8] dark:text-[#36D6B0]">
                {primaryToken
                  ? primaryToken.status === 'Called' || primaryToken.status === 'Serving'
                    ? 'Your Turn'
                    : `#${primaryToken.position}`
                  : '—'}
              </div>
              <div className="text-xs text-[#475569] dark:text-[#9BAEC2] mt-1">
                {primaryToken
                  ? `${Math.max(0, primaryToken.position - 1)} customers ahead`
                  : 'No active wait'}
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-5">
              <div className="text-xs text-[#475569] dark:text-[#9BAEC2]">Estimated Wait</div>
              <div className="font-mono-tabular text-2xl font-bold mt-2">
                {primaryToken ? `${primaryToken.estimatedWaitMin} min` : '0 min'}
              </div>
              <div className="text-xs text-[#475569] dark:text-[#9BAEC2] mt-1">
                Updated {new Date(lastUpdated).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
          </div>

          {/* Primary Active Token Tracker Card */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <div className="xl:col-span-7 rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6">
              {primaryToken ? (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="text-xs text-[#475569] dark:text-[#9BAEC2]">
                        {primaryToken.orgName} · {primaryToken.branchName}
                      </div>
                      <h2 className="font-display text-xl font-bold mt-1">
                        {primaryToken.serviceName}
                      </h2>
                    </div>
                    <StatusBadge status={primaryToken.status} />
                  </div>

                  <div className="grid grid-cols-3 gap-4 p-4 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D]">
                    <div>
                      <div className="text-[11px] text-[#475569] dark:text-[#9BAEC2]">Your Token</div>
                      <div className="font-mono-tabular text-xl font-bold text-[#007BFF] dark:text-[#00C9E8] mt-0.5">
                        {primaryToken.tokenCode}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#475569] dark:text-[#9BAEC2]">Now Serving</div>
                      <div className="font-mono-tabular text-xl font-bold mt-0.5">
                        {primaryQueue
                          ? `${primaryToken.tokenCode.split('-')[0]}-${primaryQueue.currentServingNumber}`
                          : '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#475569] dark:text-[#9BAEC2]">Est. Wait</div>
                      <div className="font-mono-tabular text-xl font-bold text-[#17A2A8] dark:text-[#36D6B0] mt-0.5">
                        {primaryToken.estimatedWaitMin}m
                      </div>
                    </div>
                  </div>

                  {/* Queue Progress Bar */}
                  <div>
                    <div className="flex items-center justify-between text-xs text-[#475569] dark:text-[#9BAEC2] mb-1.5">
                      <span>Queue Progress</span>
                      <span className="font-mono-tabular">
                        {primaryToken.status === 'Waiting'
                          ? `${Math.max(0, primaryToken.position - 1)} ahead`
                          : primaryToken.counterName || 'Counter Ready'}
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-[#EDF1F7] dark:bg-[#0B1220] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#007BFF] via-[#00C9E8] to-[#36D6B0] transition-all duration-300"
                        style={{
                          width:
                            primaryToken.status === 'Serving' || primaryToken.status === 'Called'
                              ? '100%'
                              : `${Math.max(18, 100 - primaryToken.position * 18)}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('tokens')}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#007BFF] hover:bg-[#0069D9] text-white text-xs font-semibold"
                    >
                      <QrCode className="w-4 h-4" />
                      <span>Show QR Check-In Pass</span>
                    </button>
                    {primaryToken.status === 'Waiting' && (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => updateTokenStatus(primaryToken.id, 'Cancelled')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-500/30 text-rose-500 dark:text-rose-400 hover:bg-rose-500/10 text-xs font-medium"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>Leave Queue</span>
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="py-10 text-center space-y-3">
                  <Ticket className="w-8 h-8 text-[#00C9E8] mx-auto" />
                  <h3 className="font-display text-base font-semibold">No Active Queue Tokens</h3>
                  <p className="text-xs text-[#475569] dark:text-[#9BAEC2] max-w-sm mx-auto">
                    Browse participating organizations to join a virtual line and receive a live digital token.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('find')}
                    className="px-4 py-2 rounded-xl bg-[#007BFF] hover:bg-[#0069D9] text-white text-xs font-semibold"
                  >
                    Find Services
                  </button>
                </div>
              )}
            </div>

            {/* Recently Visited / Available Organizations */}
            <div className="xl:col-span-5 rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-semibold">Nearby Organizations</h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('find')}
                  className="text-xs font-medium text-[#007BFF] dark:text-[#00C9E8] hover:underline"
                >
                  Browse All
                </button>
              </div>
              <div className="divide-y divide-[#DCE4EE] dark:divide-[#26394D]">
                {organizations.slice(0, 4).map((org) => (
                  <div key={org.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">{org.name}</div>
                      <div className="text-xs text-[#475569] dark:text-[#9BAEC2]">
                        {org.category} · {org.city}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery(org.name);
                        setActiveTab('find');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#EDF1F7] dark:bg-[#111C2D] border border-[#DCE4EE] dark:border-[#26394D] text-xs font-medium hover:border-[#00C9E8] shrink-0"
                    >
                      View Queues
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FIND SERVICES */}
      {activeTab === 'find' && (
        <div className="space-y-6">
          <div className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-6 relative">
                <Search className="w-4 h-4 text-[#475569] dark:text-[#9BAEC2] absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search hospitals, banks, universities, labs..."
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] text-sm"
                />
              </div>
              <div className="md:col-span-6 relative">
                <MapPin className="w-4 h-4 text-[#475569] dark:text-[#9BAEC2] absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={cityFilter}
                  onChange={(e) => setCityFilter(e.target.value)}
                  placeholder="Filter by city or street address..."
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] text-sm"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    categoryFilter === cat
                      ? 'bg-[#007BFF] text-white'
                      : 'bg-[#EDF1F7] dark:bg-[#111C2D] text-[#475569] dark:text-[#9BAEC2] hover:text-[#0F172A] dark:hover:text-[#F4F8FC]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {filteredOrgs.map((org) => {
              const orgServices = services.filter((s) => s.orgId === org.id);
              return (
                <div
                  key={org.id}
                  className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs text-[#007BFF] dark:text-[#00C9E8] font-medium">
                        {org.category} · {org.city}
                      </div>
                      <h3 className="font-display text-lg font-bold mt-0.5">{org.name}</h3>
                      <p className="text-xs text-[#475569] dark:text-[#9BAEC2] mt-0.5">
                        {org.address}
                      </p>
                    </div>
                    <Building2 className="w-5 h-5 text-[#475569] dark:text-[#9BAEC2] shrink-0" />
                  </div>

                  <div className="divide-y divide-[#DCE4EE] dark:divide-[#26394D]">
                    {orgServices.map((svc) => {
                      const q = queues.find((item) => item.serviceId === svc.id);
                      const waiting = q?.waitingCount ?? 0;
                      const estWait = Math.max(
                        1,
                        Math.round(((waiting + 1) * svc.avgDurationMin) / Math.max(1, svc.activeCounters))
                      );
                      return (
                        <div key={svc.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <div className="text-sm font-semibold">{svc.name}</div>
                            <div className="text-xs text-[#475569] dark:text-[#9BAEC2] font-mono-tabular">
                              {waiting} waiting · ~{estWait}m wait · {q?.activeCounters || svc.activeCounters} counters
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={() => handleJoinService(org.id, svc.id)}
                            className="px-3.5 py-2 rounded-xl bg-[#007BFF] hover:bg-[#0069D9] text-white text-xs font-semibold transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
                          >
                            Join Queue
                          </button>
                        </div>
                      );
                    })}
                    {orgServices.length === 0 && (
                      <div className="py-4 text-xs text-[#475569] dark:text-[#9BAEC2]">
                        No active services listed for this organization.
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            {filteredOrgs.length === 0 && (
              <div className="lg:col-span-2 rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-10 text-center text-sm text-[#475569] dark:text-[#9BAEC2]">
                No organizations match your current filters.
              </div>
            )}
          </div>
        </div>
      )}

      {/* MY QUEUES */}
      {activeTab === 'queues' && (
        <div className="space-y-4">
          {activeTokens.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-10 text-center space-y-3">
              <Clock className="w-8 h-8 text-[#00C9E8] mx-auto" />
              <div className="font-display text-base font-semibold">You are not in any active queues</div>
              <button
                type="button"
                onClick={() => setActiveTab('find')}
                className="px-4 py-2 rounded-xl bg-[#007BFF] text-white text-xs font-semibold"
              >
                Explore Services
              </button>
            </div>
          ) : (
            activeTokens.map((tok) => {
              const q = queues.find((item) => item.id === tok.queueId);
              return (
                <div
                  key={tok.id}
                  className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
                >
                  <div className="lg:col-span-8 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs text-[#475569] dark:text-[#9BAEC2]">
                          {tok.orgName} · {tok.branchName}
                        </div>
                        <h3 className="font-display text-lg font-bold">{tok.serviceName}</h3>
                      </div>
                      <StatusBadge status={tok.status} />
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                      <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D]">
                        <div className="text-[#475569] dark:text-[#9BAEC2]">Token</div>
                        <div className="font-mono-tabular text-base font-bold text-[#007BFF] dark:text-[#00C9E8]">
                          {tok.tokenCode}
                        </div>
                      </div>
                      <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D]">
                        <div className="text-[#475569] dark:text-[#9BAEC2]">Position</div>
                        <div className="font-mono-tabular text-base font-bold">
                          {tok.status === 'Waiting' ? `#${tok.position}` : 'Active'}
                        </div>
                      </div>
                      <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D]">
                        <div className="text-[#475569] dark:text-[#9BAEC2]">Now Serving</div>
                        <div className="font-mono-tabular text-base font-bold">
                          {q ? `${tok.tokenCode.split('-')[0]}-${q.currentServingNumber}` : '—'}
                        </div>
                      </div>
                      <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D]">
                        <div className="text-[#475569] dark:text-[#9BAEC2]">Est. Wait</div>
                        <div className="font-mono-tabular text-base font-bold text-[#17A2A8] dark:text-[#36D6B0]">
                          {tok.estimatedWaitMin} min
                        </div>
                      </div>
                    </div>

                    {tok.counterName && (
                      <div className="text-xs font-medium text-[#17A2A8] dark:text-[#36D6B0]">
                        Assigned Counter: {tok.counterName}
                      </div>
                    )}

                    <div className="text-[11px] text-[#475569] dark:text-[#9BAEC2]">
                      Last updated {new Date(tok.updatedAt).toLocaleTimeString()}
                    </div>
                  </div>

                  <div className="lg:col-span-4 flex flex-col items-center justify-center p-4 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] space-y-2.5">
                    <div className="bg-white p-2.5 rounded-xl">
                      <QRCodeSVG value={`QUEUELESS|${tok.tokenCode}|${tok.id}`} size={112} />
                    </div>
                    <div className="text-[11px] font-mono-tabular text-[#475569] dark:text-[#9BAEC2]">
                      Scan at counter for check-in
                    </div>
                    {tok.status === 'Waiting' && (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => updateTokenStatus(tok.id, 'Cancelled')}
                        className="text-xs text-rose-500 hover:underline font-medium"
                      >
                        Cancel Token
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* MY TOKENS (QR Gallery) */}
      {activeTab === 'tokens' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {myTokens.map((tok) => (
            <div
              key={tok.id}
              className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 flex flex-col items-center text-center space-y-4"
            >
              <div className="w-full flex items-center justify-between">
                <span className="font-mono-tabular text-base font-bold text-[#007BFF] dark:text-[#00C9E8]">
                  {tok.tokenCode}
                </span>
                <StatusBadge status={tok.status} />
              </div>
              <div className="bg-white p-3 rounded-xl border border-[#DCE4EE]">
                <QRCodeSVG value={`QUEUELESS|${tok.tokenCode}|${tok.id}`} size={140} />
              </div>
              <div className="space-y-1">
                <div className="text-sm font-semibold">{tok.serviceName}</div>
                <div className="text-xs text-[#475569] dark:text-[#9BAEC2]">{tok.orgName}</div>
                <div className="text-xs font-mono-tabular text-[#475569] dark:text-[#9BAEC2]">
                  Issued {new Date(tok.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* NOTIFICATIONS */}
      {activeTab === 'notifications' && (
        <div className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold">Queue Notifications</h2>
            <button
              type="button"
              onClick={markAllNotificationsRead}
              className="text-xs font-medium text-[#007BFF] dark:text-[#00C9E8] hover:underline"
            >
              Mark all read
            </button>
          </div>
          <div className="divide-y divide-[#DCE4EE] dark:divide-[#26394D]">
            {notifications.filter((n) => !user || n.userId === user.uid).map((n) => (
              <div key={n.id} className="py-3.5 flex items-start justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold">{n.title}</div>
                  <p className="text-xs text-[#475569] dark:text-[#9BAEC2] mt-0.5">{n.message}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-[11px] font-mono-tabular text-[#475569] dark:text-[#9BAEC2]">
                    {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </div>
                  <button
                    type="button"
                    aria-label="Delete notification"
                    onClick={() => deleteNotification(n.id)}
                    className="p-1 text-[#9BAEC2] hover:text-rose-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
            {notifications.filter((n) => !user || n.userId === user.uid).length === 0 && (
              <div className="py-8 text-center text-xs text-[#475569] dark:text-[#9BAEC2]">
                No notifications yet. Join a queue to receive real-time turn updates.
              </div>
            )}
          </div>
        </div>
      )}

      {/* HISTORY */}
      {activeTab === 'history' && (
        <div className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 overflow-x-auto">
          <h2 className="font-display text-base font-semibold mb-4">Past Queue Visits</h2>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#DCE4EE] dark:border-[#26394D] text-[#475569] dark:text-[#9BAEC2]">
                <th className="pb-3 font-medium">Token</th>
                <th className="pb-3 font-medium">Organization</th>
                <th className="pb-3 font-medium">Service</th>
                <th className="pb-3 font-medium">Date</th>
                <th className="pb-3 font-medium">Status</th>
                <th className="pb-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE4EE] dark:divide-[#26394D]/60">
              {historyTokens.map((t) => (
                <tr key={t.id}>
                  <td className="py-3 font-mono-tabular font-semibold">{t.tokenCode}</td>
                  <td className="py-3">{t.orgName}</td>
                  <td className="py-3">{t.serviceName}</td>
                  <td className="py-3 font-mono-tabular text-[#475569] dark:text-[#9BAEC2]">
                    {new Date(t.createdAt).toLocaleDateString()}
                  </td>
                  <td className="py-3">
                    <StatusBadge status={t.status} />
                  </td>
                  <td className="py-3 text-right">
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => deleteHistoryToken(t.id)}
                      className="inline-flex items-center gap-1 text-xs text-rose-500 hover:underline font-medium disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </td>
                </tr>
              ))}
              {historyTokens.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#475569] dark:text-[#9BAEC2]">
                    Completed and cancelled visits will appear here.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* PROFILE */}
      {activeTab === 'profile' && (
        <div className="max-w-xl space-y-6">
          <form
            onSubmit={handleSaveProfile}
            className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 space-y-4"
          >
            <h2 className="font-display text-base font-semibold">Profile Information</h2>
            {profileError && (
              <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-400">
                {profileError}
              </div>
            )}
            <div>
              <label className="block text-xs text-[#475569] dark:text-[#9BAEC2] mb-1">Full Name</label>
              <input
                type="text"
                required
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[#475569] dark:text-[#9BAEC2] mb-1">Email</label>
              <input
                type="email"
                disabled
                value={user?.email || ''}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#EDF1F7] dark:bg-[#111C2D] border border-[#DCE4EE] dark:border-[#26394D] text-sm opacity-75"
              />
            </div>
            <div>
              <label className="block text-xs text-[#475569] dark:text-[#9BAEC2] mb-1">Phone Number</label>
              <input
                type="tel"
                value={profilePhone}
                onChange={(e) => setProfilePhone(e.target.value)}
                placeholder="+1 (415) 555-0100"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] text-sm"
              />
            </div>
            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={profileBusy}
                className="px-4 py-2.5 rounded-xl bg-[#007BFF] hover:bg-[#0069D9] text-white text-sm font-semibold disabled:opacity-50"
              >
                {profileBusy ? 'Saving...' : 'Save Profile'}
              </button>
              {profileSaved && <span className="text-xs text-[#17A2A8] dark:text-[#36D6B0]">Saved</span>}
            </div>
          </form>

          <form
            onSubmit={handlePasswordChange}
            className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#00C9E8]" />
              <h2 className="font-display text-base font-semibold">Change Password</h2>
            </div>
            {passwordError && (
              <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-400">
                {passwordError}
              </div>
            )}
            <div>
              <label className="block text-xs text-[#475569] dark:text-[#9BAEC2] mb-1">New Password</label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[#475569] dark:text-[#9BAEC2] mb-1">Confirm New Password</label>
              <input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] text-sm"
              />
            </div>
            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={passwordBusy}
                className="px-4 py-2.5 rounded-xl bg-[#17A2A8] hover:bg-[#148B90] text-white text-sm font-semibold disabled:opacity-50"
              >
                {passwordBusy ? 'Updating...' : 'Update Password'}
              </button>
              {passwordSaved && (
                <span className="text-xs text-[#17A2A8] dark:text-[#36D6B0]">Password updated</span>
              )}
            </div>
          </form>
        </div>
      )}

      {/* SETTINGS */}
      {activeTab === 'settings' && (
        <div className="max-w-xl rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 space-y-5">
          <h2 className="font-display text-base font-semibold">Display &amp; Notification Settings</h2>
          <div className="flex items-center justify-between py-2 border-b border-[#DCE4EE] dark:border-[#26394D]">
            <div>
              <div className="text-sm font-medium">Interface Theme</div>
              <div className="text-xs text-[#475569] dark:text-[#9BAEC2]">
                Switch between enterprise dark mode and crisp light dashboard mode
              </div>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#EDF1F7] dark:bg-[#0B1220]">
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                  theme === 'light' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#9BAEC2]'
                }`}
              >
                Light
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                  theme === 'dark' ? 'bg-[#192638] text-[#F4F8FC]' : 'text-[#475569]'
                }`}
              >
                Dark
              </button>
            </div>
          </div>
          <div className="text-xs text-[#475569] dark:text-[#9BAEC2] leading-relaxed">
            In-app queue alerts are active for your session. Email/SMS delivery requires configuring external provider credentials in deployment secrets.
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
