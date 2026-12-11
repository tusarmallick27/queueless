import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  BarChart3,
  Bell,
  Calendar,
  Cpu,
  KeyRound,
  LayoutDashboard,
  ListOrdered,
  Megaphone,
  Plus,
  QrCode,
  Search,
  Settings,
  Ticket,
  Trash2,
  Users,
  UserSquare2,
  Wrench,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AIAnalyticsPanel } from '../components/AIAnalyticsPanel';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useQueueData } from '../context/QueueDataContext';
import { useTheme } from '../context/ThemeContext';
import { DashboardLayout, SidebarNavItem } from '../layouts/DashboardLayout';
import { buildHourlyForecast } from '../prediction/engine';
import { CounterStatus, Organization, QueueToken, TokenStatus } from '../types/queueless';

const DONUT_COLORS = ['#00C9E8', '#36D6B0', '#007BFF', '#17A2A8'];

export function OrgAdminDashboard({ onExitToHome }: { onExitToHome: () => void }) {
  const { user, updateUserProfile, changePassword } = useAuth();
  const {
    schemaMissing,
    organizations,
    branches,
    services,
    counters,
    staff,
    queues,
    tokens,
    serviceEvents,
    notifications,
    activeOrgId,
    actionBusy,
    callNextCustomer,
    updateTokenStatus,
    markAllNotificationsRead,
    deleteNotification,
    createOrganization,
    updateOrganization,
    deleteOrganization,
    createService,
    deleteService,
    createCounter,
    updateCounterStatus,
    deleteCounter,
    assignStaffByEmail,
    removeStaffMember,
  } = useQueueData();
  const { theme, setTheme } = useTheme();

  const [activeTab, setActiveTab] = useState<string>('overview');
  const [statusFilter, setStatusFilter] = useState<'All' | TokenStatus>('All');
  const [tableSearch, setTableSearch] = useState('');
  const [selectedQueueId, setSelectedQueueId] = useState<string>('all');
  const [skipModalToken, setSkipModalToken] = useState<QueueToken | null>(null);
  const [skipReasonInput, setSkipReasonInput] = useState('Customer did not respond after 3 calls');
  const [transferToken, setTransferToken] = useState<QueueToken | null>(null);
  const [transferTargetQueue, setTransferTargetQueue] = useState('');
  const [qrScanInput, setQrScanInput] = useState('');
  const [qrResult, setQrResult] = useState<string | null>(null);

  const [showCreateOrg, setShowCreateOrg] = useState(false);
  const [newOrgName, setNewOrgName] = useState('');
  const [newOrgCategory, setNewOrgCategory] = useState<Organization['category']>('Healthcare');
  const [newOrgCity, setNewOrgCity] = useState('');
  const [newOrgAddress, setNewOrgAddress] = useState('');
  const [createOrgError, setCreateOrgError] = useState<string | null>(null);

  // Add Service state
  const [svcName, setSvcName] = useState('');
  const [svcCategory, setSvcCategory] = useState('General');
  const [svcPrefix, setSvcPrefix] = useState('');
  const [svcDuration, setSvcDuration] = useState(8);
  const [svcCounters, setSvcCounters] = useState(2);
  const [svcFormError, setSvcFormError] = useState<string | null>(null);

  // Assign Staff state
  const [staffEmail, setStaffEmail] = useState('');
  const [staffCounterId, setStaffCounterId] = useState('');
  const [staffServiceId, setStaffServiceId] = useState('');
  const [staffFormError, setStaffFormError] = useState<string | null>(null);

  // Add Counter state
  const [counterName, setCounterName] = useState('');
  const [counterServiceId, setCounterServiceId] = useState('');
  const [counterBranchId, setCounterBranchId] = useState('');
  const [counterFormError, setCounterFormError] = useState<string | null>(null);

  // Edit / Delete Organization state
  const activeOrg = organizations.find((o) => o.id === activeOrgId) || organizations[0];
  const [editOrgName, setEditOrgName] = useState('');
  const [editOrgCategory, setEditOrgCategory] = useState<Organization['category']>('Healthcare');
  const [editOrgCity, setEditOrgCity] = useState('');
  const [editOrgAddress, setEditOrgAddress] = useState('');
  const [editOrgError, setEditOrgError] = useState<string | null>(null);
  const [confirmDeleteOrg, setConfirmDeleteOrg] = useState(false);

  // Admin Profile & Password state
  const [adminName, setAdminName] = useState(user?.displayName || '');
  const [adminPhone, setAdminPhone] = useState(user?.phone || '');
  const [adminProfileBusy, setAdminProfileBusy] = useState(false);
  const [adminProfileError, setAdminProfileError] = useState<string | null>(null);
  const [adminProfileSaved, setAdminProfileSaved] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSaved, setPasswordSaved] = useState(false);
  const orgBranches = branches.filter((b) => b.orgId === activeOrgId);
  const orgServices = services.filter((s) => s.orgId === activeOrgId);
  const orgQueues = queues.filter((q) => q.orgId === activeOrgId);
  const orgCounters = counters.filter((c) => c.orgId === activeOrgId);
  const orgStaff = staff.filter((s) => s.orgId === activeOrgId);

  useEffect(() => {
    if (activeOrg) {
      setEditOrgName(activeOrg.name);
      setEditOrgCategory(activeOrg.category);
      setEditOrgCity(activeOrg.city);
      setEditOrgAddress(activeOrg.address);
    }
  }, [activeOrg?.id, activeOrg?.name, activeOrg?.category, activeOrg?.city, activeOrg?.address]);

  useEffect(() => {
    if (user) {
      setAdminName(user.displayName || '');
      setAdminPhone(user.phone || '');
    }
  }, [user?.uid, user?.displayName, user?.phone]);

  useEffect(() => {
    if (orgBranches.length > 0 && !orgBranches.some((b) => b.id === counterBranchId)) {
      setCounterBranchId(orgBranches[0].id);
    }
  }, [orgBranches, counterBranchId]);

  useEffect(() => {
    if (orgServices.length > 0 && !orgServices.some((s) => s.id === counterServiceId)) {
      setCounterServiceId(orgServices[0].id);
    }
  }, [orgServices, counterServiceId]);
  const orgTokens = useMemo(
    () => tokens.filter((t) => t.orgId === activeOrgId),
    [tokens, activeOrgId]
  );
  const orgEvents = useMemo(
    () => serviceEvents.filter((e) => e.orgId === activeOrgId),
    [serviceEvents, activeOrgId]
  );

  // Calculated metrics from real/demo events (zero arbitrary invented scores)
  const waitingTokens = orgTokens.filter((t) => t.status === 'Waiting');
  const completedEvents = orgEvents.filter((e) => e.eventType === 'Completed');
  const skippedOrCancelled = orgEvents.filter(
    (e) => e.eventType === 'Skipped' || e.eventType === 'Cancelled'
  ).length;
  const avgWaitMin =
    waitingTokens.length > 0
      ? Math.round(
          waitingTokens.reduce((s, t) => s + t.estimatedWaitMin, 0) / waitingTokens.length
        )
      : 0;
  const avgServiceMin =
    completedEvents.length > 0
      ? Number(
          (
            completedEvents.reduce((s, e) => s + e.serviceDurationMin, 0) /
            completedEvents.length
          ).toFixed(1)
        )
      : orgServices[0]?.avgDurationMin || 6;
  const activeCountersCount =
    orgCounters.filter((c) => c.status !== 'Offline').length ||
    activeOrg?.activeCounters ||
    0;
  const efficiencyPct =
    completedEvents.length + skippedOrCancelled > 0
      ? Math.round(
          (completedEvents.length / (completedEvents.length + skippedOrCancelled)) * 100
        )
      : null;

  const filteredTokens = useMemo(() => {
    return orgTokens
      .filter((t) => {
        const matchStatus = statusFilter === 'All' || t.status === statusFilter;
        const matchQueue = selectedQueueId === 'all' || t.queueId === selectedQueueId;
        const matchSearch =
          !tableSearch.trim() ||
          t.tokenCode.toLowerCase().includes(tableSearch.toLowerCase()) ||
          t.customerName.toLowerCase().includes(tableSearch.toLowerCase()) ||
          t.serviceName.toLowerCase().includes(tableSearch.toLowerCase());
        return matchStatus && matchQueue && matchSearch;
      })
      .sort((a, b) => a.ticketNumber - b.ticketNumber);
  }, [orgTokens, statusFilter, selectedQueueId, tableSearch]);

  const hourlyData = useMemo(
    () =>
      buildHourlyForecast(
        orgEvents,
        waitingTokens.length,
        Math.max(1, activeCountersCount),
        avgServiceMin
      ),
    [orgEvents, waitingTokens.length, activeCountersCount, avgServiceMin]
  );

  const serviceDistribution = useMemo(
    () =>
      orgServices.map((svc, idx) => ({
        name: svc.name,
        count: Math.max(
          1,
          orgTokens.filter((t) => t.serviceId === svc.id).length +
            orgEvents.filter((e) => e.serviceId === svc.id).length
        ),
        color: DONUT_COLORS[idx % DONUT_COLORS.length],
      })),
    [orgServices, orgTokens, orgEvents]
  );

  const navItems: SidebarNavItem[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'queues', label: 'Live Queues', icon: ListOrdered, badge: waitingTokens.length },
    { id: 'tokens', label: 'Token Management', icon: Ticket },
    { id: 'services', label: 'Services', icon: Wrench },
    { id: 'staff', label: 'Staff', icon: Users },
    { id: 'customers', label: 'Customers', icon: UserSquare2 },
    { id: 'schedule', label: 'Schedule', icon: Calendar },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'ai', label: 'AI Predictions', icon: Cpu },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const handleCallNextPrimary = () => {
    const targetQueue =
      selectedQueueId !== 'all'
        ? orgQueues.find((q) => q.id === selectedQueueId)
        : orgQueues.find((q) =>
            orgTokens.some((t) => t.queueId === q.id && t.status === 'Waiting')
          ) || orgQueues[0];
    if (targetQueue) {
      callNextCustomer(activeOrgId, targetQueue.id);
    }
  };

  const handleQrCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = qrScanInput.trim();
    if (!cleaned) return;
    const parts = cleaned.split('|');
    const code = parts.length >= 2 ? parts[1] : cleaned;
    const tok = tokens.find(
      (t) =>
        t.tokenCode.toLowerCase() === code.toLowerCase() ||
        t.id.toLowerCase() === cleaned.toLowerCase()
    );
    if (!tok) {
      setQrResult(`Token "${code}" not found.`);
      return;
    }
    if (tok.status === 'Waiting' || tok.status === 'Called') {
      await updateTokenStatus(tok.id, 'Serving');
      setQrResult(`Token ${tok.tokenCode} (${tok.customerName}) checked in and marked Serving.`);
      setQrScanInput('');
    } else {
      setQrResult(`Token ${tok.tokenCode} is already ${tok.status}.`);
    }
  };

  const handleCreateOrgSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateOrgError(null);
    try {
      await createOrganization({
        name: newOrgName,
        category: newOrgCategory,
        city: newOrgCity,
        address: newOrgAddress,
      });
      setShowCreateOrg(false);
      setNewOrgName('');
      setNewOrgCity('');
      setNewOrgAddress('');
    } catch (err) {
      setCreateOrgError(err instanceof Error ? err.message : 'Unable to create organization.');
    }
  };

  const handleAddService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrgId) return;
    setSvcFormError(null);
    try {
      await createService({
        orgId: activeOrgId,
        name: svcName,
        category: svcCategory || activeOrg?.category || 'General',
        prefix: svcPrefix || svcName.slice(0, 3).toUpperCase(),
        avgDurationMin: Number(svcDuration) || 6,
        activeCounters: Number(svcCounters) || 1,
      });
      setSvcName('');
      setSvcPrefix('');
    } catch (err) {
      setSvcFormError(err instanceof Error ? err.message : 'Failed adding service.');
    }
  };

  const handleAssignStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrgId) return;
    setStaffFormError(null);
    try {
      await assignStaffByEmail({
        orgId: activeOrgId,
        email: staffEmail,
        counterId: staffCounterId || undefined,
        serviceId: staffServiceId || undefined,
      });
      setStaffEmail('');
    } catch (err) {
      setStaffFormError(err instanceof Error ? err.message : 'Unable to assign staff.');
    }
  };

  const handleAddCounter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrgId) return;
    setCounterFormError(null);
    const branchId = counterBranchId || orgBranches[0]?.id || '';
    const serviceId = counterServiceId || orgServices[0]?.id || '';
    if (!branchId || !serviceId) {
      setCounterFormError('Create at least one branch and service before adding a counter.');
      return;
    }
    try {
      await createCounter({
        orgId: activeOrgId,
        branchId,
        serviceId,
        name: counterName,
      });
      setCounterName('');
    } catch (err) {
      setCounterFormError(err instanceof Error ? err.message : 'Failed adding counter.');
    }
  };

  const handleUpdateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrg) return;
    setEditOrgError(null);
    try {
      await updateOrganization(activeOrg.id, {
        name: editOrgName,
        category: editOrgCategory,
        city: editOrgCity,
        address: editOrgAddress,
      });
    } catch (err) {
      setEditOrgError(err instanceof Error ? err.message : 'Failed updating organization.');
    }
  };

  const handleSaveAdminProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminProfileError(null);
    setAdminProfileSaved(false);
    setAdminProfileBusy(true);
    try {
      await updateUserProfile({ displayName: adminName, phone: adminPhone });
      setAdminProfileSaved(true);
      setTimeout(() => setAdminProfileSaved(false), 2500);
    } catch (err) {
      setAdminProfileError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setAdminProfileBusy(false);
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
      title={activeOrg ? activeOrg.name : 'Organization Console'}
      subtitle="Live Supabase PostgreSQL Operations Console"
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      showOrgBranchSelector
      onExitToHome={onExitToHome}
    >
      {!schemaMissing && organizations.length === 0 && (
        <div className="mb-6 rounded-2xl bg-white dark:bg-[#192638] border border-[#00C9E8]/40 p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold">No Organization Registered Yet</h2>
            <p className="text-xs text-[#475569] dark:text-[#9BAEC2] mt-1">
              Create your organization in Supabase PostgreSQL to publish your branch, default service queue, and desk counter.
            </p>
          </div>
          <button
            type="button"
            disabled={actionBusy}
            onClick={() => setShowCreateOrg(true)}
            className="px-4 py-2 rounded-xl bg-[#007BFF] hover:bg-[#0069D9] text-white text-xs font-semibold disabled:opacity-50"
          >
            Create Your Organization
          </button>
        </div>
      )}

      {/* OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* 6 KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
            <div className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-4">
              <div className="text-xs text-[#475569] dark:text-[#9BAEC2]">Active Customers</div>
              <div className="font-mono-tabular text-2xl font-bold mt-1.5 text-[#007BFF] dark:text-[#00C9E8]">
                {waitingTokens.length}
              </div>
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-4">
              <div className="text-xs text-[#475569] dark:text-[#9BAEC2]">Current Wait Time</div>
              <div className="font-mono-tabular text-2xl font-bold mt-1.5">
                {avgWaitMin} min
              </div>
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-4">
              <div className="text-xs text-[#475569] dark:text-[#9BAEC2]">Avg Service Time</div>
              <div className="font-mono-tabular text-2xl font-bold mt-1.5">
                {avgServiceMin} min
              </div>
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-4">
              <div className="text-xs text-[#475569] dark:text-[#9BAEC2]">Active Counters</div>
              <div className="font-mono-tabular text-2xl font-bold mt-1.5 text-[#17A2A8] dark:text-[#36D6B0]">
                {activeCountersCount}
              </div>
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-4">
              <div className="text-xs text-[#475569] dark:text-[#9BAEC2]">Served (Recorded)</div>
              <div className="font-mono-tabular text-2xl font-bold mt-1.5">
                {completedEvents.length}
              </div>
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-4">
              <div className="text-xs text-[#475569] dark:text-[#9BAEC2]">Completion Rate</div>
              <div className="font-mono-tabular text-2xl font-bold mt-1.5 text-[#17A2A8] dark:text-[#36D6B0]">
                {efficiencyPct !== null ? `${efficiencyPct}%` : 'N/A'}
              </div>
            </div>
          </div>

          {/* Live Queue Table + Quick Actions */}
          <div className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold">Live Queue Control</h2>
                <p className="text-xs text-[#475569] dark:text-[#9BAEC2]">
                  Concurrency-safe token advancement across active counters
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={actionBusy || waitingTokens.length === 0}
                  onClick={handleCallNextPrimary}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#007BFF] hover:bg-[#0069D9] text-white text-xs font-semibold disabled:opacity-50"
                >
                  <Megaphone className="w-3.5 h-3.5" />
                  <span>Call Next Customer</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreateOrg(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DCE4EE] dark:border-[#26394D] text-xs font-medium hover:border-[#00C9E8]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Org</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-[#475569] dark:text-[#9BAEC2] absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={tableSearch}
                  onChange={(e) => setTableSearch(e.target.value)}
                  placeholder="Filter by token ID, customer, or service..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] text-xs"
                />
              </div>
              <select
                aria-label="Filter by queue"
                value={selectedQueueId}
                onChange={(e) => setSelectedQueueId(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] text-xs"
              >
                <option value="all">All Service Queues</option>
                {orgQueues.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.serviceName}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'All' | TokenStatus)}
                className="px-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] text-xs"
              >
                <option value="All">All Statuses</option>
                <option value="Waiting">Waiting</option>
                <option value="Called">Called</option>
                <option value="Serving">Serving</option>
                <option value="Completed">Completed</option>
                <option value="Skipped">Skipped</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#DCE4EE] dark:border-[#26394D] text-[#475569] dark:text-[#9BAEC2]">
                    <th className="pb-3 font-medium">Token ID</th>
                    <th className="pb-3 font-medium">Customer</th>
                    <th className="pb-3 font-medium">Service</th>
                    <th className="pb-3 font-medium">Position</th>
                    <th className="pb-3 font-medium">Wait Time</th>
                    <th className="pb-3 font-medium">Status</th>
                    <th className="pb-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE4EE] dark:divide-[#26394D]/60">
                  {filteredTokens.map((tok) => {
                    const isTerminal = ['Completed', 'Cancelled', 'Skipped'].includes(tok.status);
                    return (
                      <tr key={tok.id} className="hover:bg-[#F5F7FA]/60 dark:hover:bg-[#111C2D]/60">
                        <td className="py-3 font-mono-tabular font-semibold text-[#007BFF] dark:text-[#00C9E8]">
                          {tok.tokenCode}
                        </td>
                        <td className="py-3 font-medium">{tok.customerName}</td>
                        <td className="py-3 text-[#475569] dark:text-[#9BAEC2]">{tok.serviceName}</td>
                        <td className="py-3 font-mono-tabular">
                          {tok.position > 0 ? `#${tok.position}` : '—'}
                        </td>
                        <td className="py-3 font-mono-tabular">{tok.estimatedWaitMin}m</td>
                        <td className="py-3">
                          <StatusBadge status={tok.status} />
                        </td>
                        <td className="py-3 text-right">
                          {!isTerminal ? (
                            <div className="inline-flex items-center gap-2 whitespace-nowrap">
                              {tok.status === 'Waiting' && (
                                <button
                                  type="button"
                                  disabled={actionBusy}
                                  onClick={() => updateTokenStatus(tok.id, 'Called')}
                                  className="text-xs font-medium text-[#007BFF] dark:text-[#00C9E8] hover:underline"
                                >
                                  Call
                                </button>
                              )}
                              {tok.status === 'Called' && (
                                <button
                                  type="button"
                                  disabled={actionBusy}
                                  onClick={() => updateTokenStatus(tok.id, 'Serving')}
                                  className="text-xs font-medium text-[#007BFF] dark:text-[#00C9E8] hover:underline"
                                >
                                  Serve
                                </button>
                              )}
                              {(tok.status === 'Called' || tok.status === 'Serving') && (
                                <button
                                  type="button"
                                  disabled={actionBusy}
                                  onClick={() => updateTokenStatus(tok.id, 'Completed')}
                                  className="text-xs font-medium text-[#17A2A8] dark:text-[#36D6B0] hover:underline"
                                >
                                  Complete
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={actionBusy}
                                onClick={() => setSkipModalToken(tok)}
                                className="text-xs font-medium text-amber-500 hover:underline"
                              >
                                Skip
                              </button>
                              {orgQueues.length > 1 && (
                                <button
                                  type="button"
                                  disabled={actionBusy}
                                  onClick={() => {
                                    setTransferToken(tok);
                                    const alt = orgQueues.find((q) => q.id !== tok.queueId);
                                    setTransferTargetQueue(alt?.id || '');
                                  }}
                                  className="text-xs font-medium text-[#475569] dark:text-[#9BAEC2] hover:underline"
                                >
                                  Transfer
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={actionBusy}
                                onClick={() => updateTokenStatus(tok.id, 'Cancelled')}
                                className="text-xs font-medium text-rose-500 hover:underline"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-[#475569] dark:text-[#9BAEC2]">
                              {tok.skipReason || 'Closed'}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {filteredTokens.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-[#475569] dark:text-[#9BAEC2]">
                        No tokens match the selected filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Charts + Staff Performance Row */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <div className="xl:col-span-5 rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-5">
              <h3 className="font-display text-base font-semibold mb-1">Hourly Arrival Volume</h3>
              <p className="text-xs text-[#475569] dark:text-[#9BAEC2] mb-4">
                Calculated from logged events &amp; baseline projections
              </p>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={hourlyData}>
                    <CartesianGrid stroke="#26394D" strokeDasharray="3 3" opacity={0.25} />
                    <XAxis dataKey="hour" stroke="#9BAEC2" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="#9BAEC2" fontSize={11} tickLine={false} axisLine={false} width={26} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0B1220',
                        border: '1px solid #26394D',
                        borderRadius: '10px',
                        fontSize: '12px',
                        color: '#F4F8FC',
                      }}
                    />
                    <Bar dataKey="arrivals" name="Arrivals" fill="#00C9E8" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="xl:col-span-3 rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-5">
              <h3 className="font-display text-base font-semibold mb-1">Service Distribution</h3>
              <p className="text-xs text-[#475569] dark:text-[#9BAEC2] mb-2">Active queue share</p>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={serviceDistribution}
                      dataKey="count"
                      nameKey="name"
                      innerRadius={36}
                      outerRadius={62}
                      paddingAngle={3}
                    >
                      {serviceDistribution.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0B1220',
                        border: '1px solid #26394D',
                        borderRadius: '10px',
                        fontSize: '12px',
                        color: '#F4F8FC',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1">
                {serviceDistribution.map((s) => (
                  <div key={s.name} className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <span className="w-2 h-2 rounded-sm shrink-0" style={{ backgroundColor: s.color }} />
                      <span className="truncate">{s.name}</span>
                    </span>
                    <span className="font-mono-tabular">{s.count}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="xl:col-span-4 rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-5 space-y-3">
              <h3 className="font-display text-base font-semibold">Staff Performance (Event-Derived)</h3>
              <div className="divide-y divide-[#DCE4EE] dark:divide-[#26394D]">
                {orgStaff.map((st) => {
                  const evs = orgEvents.filter(
                    (e) => e.staffUid === st.uid && e.eventType === 'Completed'
                  );
                  const realAvg =
                    evs.length > 0
                      ? Number(
                          (
                            evs.reduce((sum, e) => sum + e.serviceDurationMin, 0) / evs.length
                          ).toFixed(1)
                        )
                      : st.avgServiceMin;
                  return (
                    <div key={st.uid} className="py-3 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-semibold">{st.displayName}</div>
                        <div className="text-[#475569] dark:text-[#9BAEC2]">
                          {st.active ? 'On Duty' : 'Off Duty'} · {st.servedCount + evs.length} served
                        </div>
                      </div>
                      <span className="font-mono-tabular font-semibold text-[#17A2A8] dark:text-[#36D6B0]">
                        {realAvg}m avg
                      </span>
                    </div>
                  );
                })}
                {orgStaff.length === 0 && (
                  <div className="py-6 text-xs text-[#475569] dark:text-[#9BAEC2]">
                    No staff members assigned yet.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* LIVE QUEUES */}
      {activeTab === 'queues' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {orgQueues.map((q) => {
            const qWaiting = orgTokens.filter(
              (t) => t.queueId === q.id && t.status === 'Waiting'
            );
            return (
              <div
                key={q.id}
                className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 space-y-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold">{q.serviceName}</h3>
                    <div className="text-xs text-[#475569] dark:text-[#9BAEC2] font-mono-tabular mt-0.5">
                      Now Serving #{q.currentServingNumber} · {q.activeCounters} counters
                    </div>
                  </div>
                  <span className="font-mono-tabular text-sm font-bold text-[#007BFF] dark:text-[#00C9E8]">
                    {qWaiting.length} waiting
                  </span>
                </div>
                <button
                  type="button"
                  disabled={actionBusy || qWaiting.length === 0}
                  onClick={() => callNextCustomer(activeOrgId, q.id)}
                  className="w-full py-2.5 rounded-xl bg-[#007BFF] hover:bg-[#0069D9] text-white text-xs font-semibold disabled:opacity-50"
                >
                  Call Next Token
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* TOKEN MANAGEMENT + QR CHECK-IN */}
      {activeTab === 'tokens' && (
        <div className="space-y-6">
          <form
            onSubmit={handleQrCheckIn}
            className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 flex flex-wrap items-end gap-4"
          >
            <div className="flex-1 min-w-[240px]">
              <label className="block text-xs font-medium text-[#475569] dark:text-[#9BAEC2] mb-1.5">
                QR Check-In Verification (Paste QR Payload or Token Code)
              </label>
              <div className="relative">
                <QrCode className="w-4 h-4 text-[#00C9E8] absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={qrScanInput}
                  onChange={(e) => setQrScanInput(e.target.value)}
                  placeholder="MED-105 or QUEUELESS|MED-105|tok_med_105"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] font-mono-tabular text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={actionBusy}
              className="px-5 py-2.5 rounded-xl bg-[#17A2A8] hover:bg-[#148B90] text-white text-sm font-semibold"
            >
              Verify &amp; Serve
            </button>
            {qrResult && (
              <div className="w-full text-xs text-[#007BFF] dark:text-[#00C9E8]">{qrResult}</div>
            )}
          </form>

          <div className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 overflow-x-auto">
            <h3 className="font-display text-base font-semibold mb-4">All Organization Tokens</h3>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#DCE4EE] dark:border-[#26394D] text-[#475569] dark:text-[#9BAEC2]">
                  <th className="pb-3 font-medium">Token</th>
                  <th className="pb-3 font-medium">Customer</th>
                  <th className="pb-3 font-medium">Service</th>
                  <th className="pb-3 font-medium">Status</th>
                  <th className="pb-3 font-medium">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE4EE] dark:divide-[#26394D]/60">
                {orgTokens.map((t) => (
                  <tr key={t.id}>
                    <td className="py-2.5 font-mono-tabular font-semibold">{t.tokenCode}</td>
                    <td className="py-2.5">{t.customerName}</td>
                    <td className="py-2.5">{t.serviceName}</td>
                    <td className="py-2.5">
                      <StatusBadge status={t.status} />
                    </td>
                    <td className="py-2.5 font-mono-tabular text-[#475569] dark:text-[#9BAEC2]">
                      {new Date(t.updatedAt).toLocaleTimeString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SERVICES */}
      {activeTab === 'services' && (
        <div className="space-y-6">
          {activeOrg && (
            <form
              onSubmit={handleAddService}
              className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold">Add Service Queue</h2>
                <span className="text-xs text-[#475569] dark:text-[#9BAEC2]">
                  Creates service + live queue automatically
                </span>
              </div>
              {svcFormError && (
                <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2 text-xs text-rose-400">
                  {svcFormError}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <input
                  type="text"
                  required
                  minLength={2}
                  value={svcName}
                  onChange={(e) => setSvcName(e.target.value)}
                  placeholder="Service name (e.g. Cardiology)"
                  className="lg:col-span-2 px-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] text-xs"
                />
                <input
                  type="text"
                  value={svcCategory}
                  onChange={(e) => setSvcCategory(e.target.value)}
                  placeholder="Category"
                  className="px-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] text-xs"
                />
                <input
                  type="text"
                  required
                  maxLength={5}
                  value={svcPrefix}
                  onChange={(e) => setSvcPrefix(e.target.value.toUpperCase())}
                  placeholder="Prefix (e.g. CAR)"
                  className="px-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] font-mono-tabular text-xs"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={svcDuration}
                    onChange={(e) => setSvcDuration(Number(e.target.value))}
                    title="Average duration in minutes"
                    className="w-20 px-2.5 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] font-mono-tabular text-xs"
                  />
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={svcCounters}
                    onChange={(e) => setSvcCounters(Number(e.target.value))}
                    title="Active counters"
                    className="w-20 px-2.5 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] font-mono-tabular text-xs"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={actionBusy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#007BFF] hover:bg-[#0069D9] text-white text-xs font-semibold disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Service</span>
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {orgServices.map((svc) => (
              <div
                key={svc.id}
                className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tabular text-xs font-bold text-[#007BFF] dark:text-[#00C9E8]">
                    Prefix: {svc.prefix}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#475569] dark:text-[#9BAEC2]">{svc.category}</span>
                    <button
                      type="button"
                      aria-label={`Delete ${svc.name}`}
                      disabled={actionBusy}
                      onClick={() => deleteService(svc.id)}
                      className="p-1 text-[#9BAEC2] hover:text-rose-400 disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <h3 className="font-display text-base font-bold">{svc.name}</h3>
                <div className="text-xs text-[#475569] dark:text-[#9BAEC2] font-mono-tabular">
                  Avg Duration: {svc.avgDurationMin}m · Active Counters: {svc.activeCounters}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* STAFF */}
      {activeTab === 'staff' && (
        <div className="space-y-6">
          {activeOrg && (
            <form
              onSubmit={handleAssignStaff}
              className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 space-y-4"
            >
              <div>
                <h2 className="font-display text-base font-semibold">Assign Registered Staff by Email</h2>
                <p className="text-xs text-[#475569] dark:text-[#9BAEC2] mt-0.5">
                  Staff members must create their QUEUELESS account first before being linked to a counter.
                </p>
              </div>
              {staffFormError && (
                <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2 text-xs text-rose-400">
                  {staffFormError}
                </div>
              )}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  type="email"
                  required
                  value={staffEmail}
                  onChange={(e) => setStaffEmail(e.target.value)}
                  placeholder="staff@organization.com"
                  className="px-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] text-xs"
                />
                <select
                  aria-label="Assign counter"
                  value={staffCounterId}
                  onChange={(e) => setStaffCounterId(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] text-xs"
                >
                  <option value="">Select counter (optional)</option>
                  {orgCounters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Assign service"
                  value={staffServiceId}
                  onChange={(e) => setStaffServiceId(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] text-xs"
                >
                  <option value="">Select service (optional)</option>
                  {orgServices.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={actionBusy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#007BFF] hover:bg-[#0069D9] text-white text-xs font-semibold disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Assign Staff Member</span>
              </button>
            </form>
          )}

          <div className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 overflow-x-auto">
            <h2 className="font-display text-base font-semibold mb-4">Staff Roster &amp; Counters</h2>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#DCE4EE] dark:border-[#26394D] text-[#475569] dark:text-[#9BAEC2]">
                  <th className="pb-3 font-medium">Staff Name</th>
                  <th className="pb-3 font-medium">Counter</th>
                  <th className="pb-3 font-medium">Service</th>
                  <th className="pb-3 font-medium">Served</th>
                  <th className="pb-3 font-medium">Avg Duration</th>
                  <th className="pb-3 font-medium">Duty Status</th>
                  <th className="pb-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE4EE] dark:divide-[#26394D]/60">
                {orgStaff.map((st) => {
                  const cnt = orgCounters.find((c) => c.id === st.counterId);
                  const svc = orgServices.find((s) => s.id === st.serviceId);
                  return (
                    <tr key={st.uid}>
                      <td className="py-3 font-semibold">{st.displayName}</td>
                      <td className="py-3 font-mono-tabular">{cnt?.name || st.counterId || '—'}</td>
                      <td className="py-3">{svc?.name || st.serviceId || '—'}</td>
                      <td className="py-3 font-mono-tabular">{st.servedCount}</td>
                      <td className="py-3 font-mono-tabular">{st.avgServiceMin}m</td>
                      <td className="py-3 text-[#17A2A8] dark:text-[#36D6B0] font-medium">
                        {st.active ? 'Active' : 'Offline'}
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => removeStaffMember(activeOrgId, st.uid)}
                          className="inline-flex items-center gap-1 text-xs text-rose-500 hover:underline font-medium disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {orgStaff.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-[#475569] dark:text-[#9BAEC2]">
                      No staff assigned yet. Use the form above to link a registered staff account.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CUSTOMERS */}
      {activeTab === 'customers' && (
        <div className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 overflow-x-auto">
          <h2 className="font-display text-base font-semibold mb-4">Recent Organization Visitors</h2>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#DCE4EE] dark:border-[#26394D] text-[#475569] dark:text-[#9BAEC2]">
                <th className="pb-3 font-medium">Visitor Name</th>
                <th className="pb-3 font-medium">Latest Token</th>
                <th className="pb-3 font-medium">Service</th>
                <th className="pb-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE4EE] dark:divide-[#26394D]/60">
              {orgTokens.map((t) => (
                <tr key={t.id}>
                  <td className="py-2.5 font-medium">{t.customerName}</td>
                  <td className="py-2.5 font-mono-tabular">{t.tokenCode}</td>
                  <td className="py-2.5">{t.serviceName}</td>
                  <td className="py-2.5">
                    <StatusBadge status={t.status} />
                  </td>
                </tr>
              ))}
              {orgTokens.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-[#475569] dark:text-[#9BAEC2]">
                    Customer check-ins and queue joins will appear here.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* SCHEDULE & COUNTERS */}
      {activeTab === 'schedule' && (
        <div className="space-y-6">
          {activeOrg && (
            <form
              onSubmit={handleAddCounter}
              className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 space-y-4"
            >
              <h2 className="font-display text-base font-semibold">Add Service Counter</h2>
              {counterFormError && (
                <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2 text-xs text-rose-400">
                  {counterFormError}
                </div>
              )}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  minLength={2}
                  value={counterName}
                  onChange={(e) => setCounterName(e.target.value)}
                  placeholder="Counter name (e.g. Desk B2)"
                  className="px-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] text-xs"
                />
                <select
                  aria-label="Counter branch"
                  value={counterBranchId}
                  onChange={(e) => setCounterBranchId(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] text-xs"
                >
                  {orgBranches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Counter service"
                  value={counterServiceId}
                  onChange={(e) => setCounterServiceId(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] text-xs"
                >
                  {orgServices.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={actionBusy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#007BFF] hover:bg-[#0069D9] text-white text-xs font-semibold disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Counter</span>
              </button>
            </form>
          )}

          <div className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 space-y-4">
            <h2 className="font-display text-base font-semibold">Counter Operating Windows</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {orgCounters.map((cnt) => (
                <div
                  key={cnt.id}
                  className="p-4 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] space-y-3 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-sm">{cnt.name}</div>
                      <div className="text-[#475569] dark:text-[#9BAEC2]">
                        {cnt.staffName || 'Unassigned'} · {cnt.status}
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={`Delete ${cnt.name}`}
                      disabled={actionBusy}
                      onClick={() => deleteCounter(cnt.id)}
                      className="p-1 text-[#9BAEC2] hover:text-rose-400 disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(['Online', 'Paused', 'Offline'] as CounterStatus[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        disabled={actionBusy || cnt.status === st}
                        onClick={() => updateCounterStatus(cnt.id, st)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                          cnt.status === st
                            ? 'bg-[#007BFF] text-white border-[#007BFF]'
                            : 'border-[#DCE4EE] dark:border-[#26394D] text-[#475569] dark:text-[#9BAEC2] hover:border-[#00C9E8]'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ANALYTICS & AI PREDICTIONS */}
      {(activeTab === 'analytics' || activeTab === 'ai') && <AIAnalyticsPanel />}

      {/* NOTIFICATIONS */}
      {activeTab === 'notifications' && (
        <div className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold">Operations Activity &amp; Alerts</h2>
            <button
              type="button"
              onClick={markAllNotificationsRead}
              className="text-xs font-medium text-[#007BFF] dark:text-[#00C9E8] hover:underline"
            >
              Mark all read
            </button>
          </div>
          <div className="divide-y divide-[#DCE4EE] dark:divide-[#26394D]">
            {notifications.map((n) => (
              <div key={n.id} className="py-3 text-xs flex justify-between items-start gap-4">
                <div>
                  <div className="font-semibold">{n.title}</div>
                  <div className="text-[#475569] dark:text-[#9BAEC2]">{n.message}</div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono-tabular text-[#475569] dark:text-[#9BAEC2]">
                    {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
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
            {notifications.length === 0 && (
              <div className="py-8 text-center text-xs text-[#475569] dark:text-[#9BAEC2]">
                No notifications yet.
              </div>
            )}
          </div>
        </div>
      )}

      {/* SETTINGS */}
      {activeTab === 'settings' && (
        <div className="max-w-2xl space-y-6">
          <div className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 space-y-5">
            <h2 className="font-display text-base font-semibold">Organization Console Settings</h2>
            <div className="flex items-center justify-between py-2 border-b border-[#DCE4EE] dark:border-[#26394D]">
              <div>
                <div className="text-sm font-medium">Console Theme</div>
                <div className="text-xs text-[#475569] dark:text-[#9BAEC2]">
                  Dark Enterprise Mode (Default) or Crisp Light Mode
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
            <button
              type="button"
              onClick={() => setShowCreateOrg(true)}
              className="px-4 py-2.5 rounded-xl bg-[#007BFF] hover:bg-[#0069D9] text-white text-xs font-semibold"
            >
              Register Another Organization
            </button>
          </div>

          {activeOrg && (
            <form
              onSubmit={handleUpdateOrg}
              className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 space-y-4"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-base font-semibold">Edit Organization Details</h2>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOrg(true)}
                  className="inline-flex items-center gap-1.5 text-xs text-rose-500 hover:underline font-medium"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Organization</span>
                </button>
              </div>
              {editOrgError && (
                <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2 text-xs text-rose-400">
                  {editOrgError}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#475569] dark:text-[#9BAEC2] mb-1">
                    Organization Name
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={editOrgName}
                    onChange={(e) => setEditOrgName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#475569] dark:text-[#9BAEC2] mb-1">Category</label>
                  <select
                    value={editOrgCategory}
                    onChange={(e) => setEditOrgCategory(e.target.value as Organization['category'])}
                    className="w-full px-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] text-sm"
                  >
                    <option value="Healthcare">Healthcare</option>
                    <option value="Banking">Banking</option>
                    <option value="Education">Education</option>
                    <option value="Government">Government</option>
                    <option value="Diagnostics">Diagnostics</option>
                    <option value="Hospitality">Hospitality</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#475569] dark:text-[#9BAEC2] mb-1">City</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={editOrgCity}
                    onChange={(e) => setEditOrgCity(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#475569] dark:text-[#9BAEC2] mb-1">Address</label>
                  <input
                    type="text"
                    required
                    minLength={4}
                    value={editOrgAddress}
                    onChange={(e) => setEditOrgAddress(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={actionBusy}
                className="px-4 py-2 rounded-xl bg-[#17A2A8] hover:bg-[#148B90] text-white text-xs font-semibold disabled:opacity-50"
              >
                Save Organization Changes
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <form
              onSubmit={handleSaveAdminProfile}
              className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 space-y-4"
            >
              <h2 className="font-display text-base font-semibold">Admin Profile</h2>
              {adminProfileError && (
                <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-xs text-rose-400">
                  {adminProfileError}
                </div>
              )}
              <div>
                <label className="block text-xs text-[#475569] dark:text-[#9BAEC2] mb-1">Name</label>
                <input
                  type="text"
                  required
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-[#475569] dark:text-[#9BAEC2] mb-1">Phone</label>
                <input
                  type="tel"
                  value={adminPhone}
                  onChange={(e) => setAdminPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] text-sm"
                />
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="submit"
                  disabled={adminProfileBusy}
                  className="px-4 py-2 rounded-xl bg-[#007BFF] text-white text-xs font-semibold disabled:opacity-50"
                >
                  {adminProfileBusy ? 'Saving...' : 'Save Profile'}
                </button>
                {adminProfileSaved && (
                  <span className="text-xs text-[#17A2A8] dark:text-[#36D6B0]">Saved</span>
                )}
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
                <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-xs text-rose-400">
                  {passwordError}
                </div>
              )}
              <div>
                <label className="block text-xs text-[#475569] dark:text-[#9BAEC2] mb-1">
                  New Password
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-[#475569] dark:text-[#9BAEC2] mb-1">
                  Confirm Password
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] text-sm"
                />
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="submit"
                  disabled={passwordBusy}
                  className="px-4 py-2 rounded-xl bg-[#17A2A8] text-white text-xs font-semibold disabled:opacity-50"
                >
                  {passwordBusy ? 'Updating...' : 'Update Password'}
                </button>
                {passwordSaved && (
                  <span className="text-xs text-[#17A2A8] dark:text-[#36D6B0]">Updated</span>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Skip Reason Modal */}
      {skipModalToken && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 space-y-4">
            <h3 className="font-display text-base font-semibold">
              Skip Token {skipModalToken.tokenCode}
            </h3>
            <p className="text-xs text-[#475569] dark:text-[#9BAEC2]">
              Record a reason before skipping {skipModalToken.customerName}.
            </p>
            <input
              type="text"
              value={skipReasonInput}
              onChange={(e) => setSkipReasonInput(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSkipModalToken(null)}
                className="px-4 py-2 rounded-xl text-xs font-medium border border-[#DCE4EE] dark:border-[#26394D]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await updateTokenStatus(skipModalToken.id, 'Skipped', {
                    skipReason: skipReasonInput,
                  });
                  setSkipModalToken(null);
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-amber-500 text-slate-950"
              >
                Confirm Skip
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transfer Queue Modal */}
      {transferToken && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 space-y-4">
            <div className="flex items-center gap-2">
              <ArrowRightLeft className="w-4 h-4 text-[#00C9E8]" />
              <h3 className="font-display text-base font-semibold">
                Transfer {transferToken.tokenCode}
              </h3>
            </div>
            <select
              value={transferTargetQueue}
              onChange={(e) => setTransferTargetQueue(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] text-sm"
            >
              {orgQueues
                .filter((q) => q.id !== transferToken.queueId)
                .map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.serviceName}
                  </option>
                ))}
            </select>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTransferToken(null)}
                className="px-4 py-2 rounded-xl text-xs font-medium border border-[#DCE4EE] dark:border-[#26394D]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (transferTargetQueue) {
                    await updateTokenStatus(transferToken.id, 'Waiting', {
                      targetQueueId: transferTargetQueue,
                    });
                  }
                  setTransferToken(null);
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#007BFF] text-white"
              >
                Transfer Customer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Organization Modal */}
      {showCreateOrg && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateOrgSubmit}
            className="max-w-md w-full rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 space-y-4"
          >
            <h3 className="font-display text-base font-semibold">Register New Organization</h3>
            {createOrgError && (
              <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-xs text-rose-400">
                {createOrgError}
              </div>
            )}
            <input
              type="text"
              required
              minLength={2}
              value={newOrgName}
              onChange={(e) => setNewOrgName(e.target.value)}
              placeholder="Organization name"
              className="w-full px-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] text-sm"
            />
            <select
              value={newOrgCategory}
              onChange={(e) => setNewOrgCategory(e.target.value as Organization['category'])}
              className="w-full px-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] text-sm"
            >
              <option value="Healthcare">Healthcare</option>
              <option value="Banking">Banking</option>
              <option value="Education">Education</option>
              <option value="Government">Government</option>
              <option value="Diagnostics">Diagnostics</option>
              <option value="Hospitality">Hospitality</option>
            </select>
            <input
              type="text"
              required
              minLength={2}
              value={newOrgCity}
              onChange={(e) => setNewOrgCity(e.target.value)}
              placeholder="City"
              className="w-full px-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] text-sm"
            />
            <input
              type="text"
              required
              minLength={4}
              value={newOrgAddress}
              onChange={(e) => setNewOrgAddress(e.target.value)}
              placeholder="Street address"
              className="w-full px-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowCreateOrg(false);
                  setCreateOrgError(null);
                }}
                className="px-4 py-2 rounded-xl text-xs font-medium border border-[#DCE4EE] dark:border-[#26394D]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={actionBusy}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#007BFF] text-white disabled:opacity-50"
              >
                {actionBusy ? 'Creating...' : 'Create Organization'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Organization Confirmation Modal */}
      {confirmDeleteOrg && activeOrg && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 space-y-4">
            <h3 className="font-display text-base font-semibold">
              Delete {activeOrg.name}?
            </h3>
            <p className="text-xs text-[#475569] dark:text-[#9BAEC2] leading-relaxed">
              This permanently removes the organization along with its branches, services, counters, queues, and tokens in Supabase PostgreSQL.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteOrg(false)}
                className="px-4 py-2 rounded-xl text-xs font-medium border border-[#DCE4EE] dark:border-[#26394D]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={async () => {
                  await deleteOrganization(activeOrg.id);
                  setConfirmDeleteOrg(false);
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-rose-500 text-white disabled:opacity-50"
              >
                {actionBusy ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
