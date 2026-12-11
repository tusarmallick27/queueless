import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  History,
  KeyRound,
  LayoutDashboard,
  Megaphone,
  Play,
  QrCode,
  SkipForward,
  User,
} from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useQueueData } from '../context/QueueDataContext';
import { DashboardLayout, SidebarNavItem } from '../layouts/DashboardLayout';
import { CounterStatus } from '../types/queueless';

export function StaffDashboard({ onExitToHome }: { onExitToHome: () => void }) {
  const { user, updateUserProfile, changePassword } = useAuth();
  const {
    schemaMissing,
    organizations,
    services,
    counters,
    queues,
    tokens,
    serviceEvents,
    activeOrgId,
    actionBusy,
    callNextCustomer,
    updateTokenStatus,
    updateCounterStatus,
  } = useQueueData();

  const [activeTab, setActiveTab] = useState('desk');
  const [qrInput, setQrInput] = useState('');
  const [qrFeedback, setQrFeedback] = useState<string | null>(null);
  const [skipReason, setSkipReason] = useState('Absent when called');
  const [profileName, setProfileName] = useState(user?.displayName || '');
  const [profilePhone, setProfilePhone] = useState(user?.phone || '');
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSaved, setProfileSaved] = useState(false);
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

  // Scope strictly to the staff member's authorized organization
  const authorizedOrgId = user?.orgId || (user?.role === 'platform_admin' ? activeOrgId : '');
  const org = organizations.find((o) => o.id === authorizedOrgId);
  const isUnassignedStaff = Boolean(
    !schemaMissing && user && user.role === 'staff' && !user.orgId
  );

  const assignedCounter =
    counters.find((c) => c.id === user?.assignedCounterId) ||
    counters.find((c) => c.orgId === authorizedOrgId) ||
    counters[0];

  const assignedServiceId =
    user?.assignedServiceId || assignedCounter?.serviceId || services.find((s) => s.orgId === authorizedOrgId)?.id;
  const assignedService = services.find((s) => s.id === assignedServiceId);
  const assignedQueue = queues.find(
    (q) => q.orgId === authorizedOrgId && q.serviceId === assignedServiceId
  ) || queues.find((q) => q.orgId === authorizedOrgId);

  const orgTokens = useMemo(
    () => tokens.filter((t) => t.orgId === authorizedOrgId),
    [tokens, authorizedOrgId]
  );

  const queueWaitingTokens = useMemo(
    () =>
      orgTokens
        .filter((t) => (!assignedQueue || t.queueId === assignedQueue.id) && t.status === 'Waiting')
        .sort((a, b) => a.ticketNumber - b.ticketNumber),
    [orgTokens, assignedQueue]
  );

  const currentCustomer = useMemo(
    () =>
      orgTokens.find(
        (t) =>
          (t.status === 'Serving' || t.status === 'Called') &&
          (t.staffUid === user?.uid ||
            t.counterId === assignedCounter?.id ||
            t.queueId === assignedQueue?.id)
      ) || null,
    [orgTokens, user?.uid, assignedCounter?.id, assignedQueue?.id]
  );

  const staffHistory = useMemo(
    () =>
      serviceEvents
        .filter(
          (e) =>
            e.orgId === authorizedOrgId &&
            (!user || e.staffUid === user.uid || user.role === 'platform_admin')
        )
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
    [serviceEvents, authorizedOrgId, user]
  );

  const navItems: SidebarNavItem[] = [
    { id: 'desk', label: 'Counter Desk', icon: LayoutDashboard },
    { id: 'queue', label: 'Assigned Queue', icon: ClipboardList, badge: queueWaitingTokens.length },
    { id: 'qr', label: 'QR Check-In', icon: QrCode },
    { id: 'history', label: 'Daily History', icon: History },
    { id: 'profile', label: 'Staff Profile', icon: User },
  ];

  const handleQrVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = qrInput.trim();
    if (!cleaned) return;
    const parts = cleaned.split('|');
    const codeOrId = parts.length >= 2 ? parts[1] : cleaned;
    const matched = orgTokens.find(
      (t) =>
        t.tokenCode.toLowerCase() === codeOrId.toLowerCase() ||
        t.id.toLowerCase() === cleaned.toLowerCase()
    );
    if (!matched) {
      setQrFeedback(`No token matching "${codeOrId}" found in ${org?.name || 'your organization'}.`);
      return;
    }
    if (matched.status === 'Waiting' || matched.status === 'Called') {
      await updateTokenStatus(matched.id, 'Serving');
      setQrFeedback(`Checked in ${matched.tokenCode} (${matched.customerName}) and started service.`);
      setQrInput('');
    } else {
      setQrFeedback(`Token ${matched.tokenCode} is currently ${matched.status}.`);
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
      setProfileError(err instanceof Error ? err.message : 'Unable to save profile.');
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
      title="Staff Counter Workspace"
      subtitle={`${org?.name || 'Unassigned Organization'} · ${assignedCounter?.name || 'No Counter Assigned'} · ${assignedService?.name || 'Service Desk'}`}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      onExitToHome={onExitToHome}
    >
      {isUnassignedStaff && (
        <div className="mb-6 rounded-2xl bg-white dark:bg-[#192638] border border-[#00C9E8]/40 p-6 space-y-2">
          <h2 className="font-display text-base font-semibold">
            Your Staff account is not linked to an organization yet
          </h2>
          <p className="text-xs text-[#475569] dark:text-[#9BAEC2] leading-relaxed">
            Ask your Organization Admin to assign your account email (
            <span className="font-mono-tabular font-semibold text-[#007BFF] dark:text-[#00C9E8]">
              {user?.email}
            </span>
            ) under <span className="font-semibold">Staff &rarr; Assign Registered Staff by Email</span>. Once assigned, your counter and queue controls will appear automatically.
          </p>
        </div>
      )}

      {activeTab === 'desk' && (
        <div className="space-y-6">
          {/* Assigned Counter Header Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs text-[#475569] dark:text-[#9BAEC2]">Assigned Counter</div>
                {assignedCounter && (
                  <span className="font-mono-tabular text-[11px] font-semibold text-[#17A2A8] dark:text-[#36D6B0]">
                    {assignedCounter.status}
                  </span>
                )}
              </div>
              <div className="font-display text-lg font-bold text-[#007BFF] dark:text-[#00C9E8]">
                {assignedCounter?.name || 'Not Assigned'}
              </div>
              <div className="text-xs text-[#475569] dark:text-[#9BAEC2]">
                {assignedService?.name || 'No service assigned'}
              </div>
              {assignedCounter && (
                <div className="flex items-center gap-1.5 pt-1">
                  {(['Online', 'Paused', 'Offline'] as CounterStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={actionBusy || assignedCounter.status === st}
                      onClick={() => updateCounterStatus(assignedCounter.id, st)}
                      className={`px-2 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                        assignedCounter.status === st
                          ? 'bg-[#007BFF] text-white border-[#007BFF]'
                          : 'border-[#DCE4EE] dark:border-[#26394D] text-[#475569] dark:text-[#9BAEC2] hover:border-[#00C9E8]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-5">
              <div className="text-xs text-[#475569] dark:text-[#9BAEC2]">Customers Waiting</div>
              <div className="font-mono-tabular text-2xl font-bold mt-1">
                {queueWaitingTokens.length}
              </div>
              <div className="text-xs text-[#475569] dark:text-[#9BAEC2] mt-0.5">
                In authorized service queue
              </div>
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-5">
              <div className="text-xs text-[#475569] dark:text-[#9BAEC2]">Served This Shift</div>
              <div className="font-mono-tabular text-2xl font-bold mt-1 text-[#17A2A8] dark:text-[#36D6B0]">
                {staffHistory.filter((e) => e.eventType === 'Completed').length}
              </div>
              <div className="text-xs text-[#475569] dark:text-[#9BAEC2] mt-0.5">
                Logged service events
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Active Customer Panel */}
            <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold">Current Counter Customer</h2>
                {currentCustomer && <StatusBadge status={currentCustomer.status} />}
              </div>

              {currentCustomer ? (
                <div className="space-y-5">
                  <div className="p-5 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="text-xs text-[#475569] dark:text-[#9BAEC2]">Token Number</div>
                      <div className="font-mono-tabular text-3xl font-bold text-[#007BFF] dark:text-[#00C9E8]">
                        {currentCustomer.tokenCode}
                      </div>
                      <div className="text-sm font-semibold mt-1">{currentCustomer.customerName}</div>
                    </div>
                    <div className="text-right text-xs text-[#475569] dark:text-[#9BAEC2]">
                      <div>{currentCustomer.serviceName}</div>
                      <div className="font-mono-tabular mt-1">
                        Issued {new Date(currentCustomer.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    {currentCustomer.status === 'Called' && (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => updateTokenStatus(currentCustomer.id, 'Serving')}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#007BFF] hover:bg-[#0069D9] text-white text-sm font-semibold"
                      >
                        <Play className="w-4 h-4" />
                        <span>Start Service</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => updateTokenStatus(currentCustomer.id, 'Completed')}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#17A2A8] hover:bg-[#148B90] text-white text-sm font-semibold"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Complete Service</span>
                    </button>

                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() =>
                        updateTokenStatus(currentCustomer.id, 'Skipped', { skipReason })
                      }
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#DCE4EE] dark:border-[#26394D] hover:border-amber-500/60 text-sm font-medium"
                    >
                      <SkipForward className="w-4 h-4 text-amber-400" />
                      <span>Mark Absent</span>
                    </button>
                  </div>

                  <div>
                    <label className="block text-xs text-[#475569] dark:text-[#9BAEC2] mb-1">
                      Absence / Skip Reason (logged if marked absent)
                    </label>
                    <input
                      type="text"
                      value={skipReason}
                      onChange={(e) => setSkipReason(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] text-xs"
                    />
                  </div>
                </div>
              ) : (
                <div className="py-10 text-center space-y-4">
                  <Megaphone className="w-8 h-8 text-[#00C9E8] mx-auto" />
                  <div>
                    <div className="font-display text-base font-semibold">Counter Ready</div>
                    <p className="text-xs text-[#475569] dark:text-[#9BAEC2] mt-1">
                      {queueWaitingTokens.length > 0
                        ? `Next in line: ${queueWaitingTokens[0].tokenCode} (${queueWaitingTokens[0].customerName})`
                        : 'No customers currently waiting in this queue.'}
                    </p>
                  </div>
                  {assignedQueue && (
                    <button
                      type="button"
                      disabled={actionBusy || queueWaitingTokens.length === 0}
                      onClick={() =>
                        callNextCustomer(
                          authorizedOrgId,
                          assignedQueue.id,
                          assignedCounter?.id
                        )
                      }
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#007BFF] hover:bg-[#0069D9] text-white text-sm font-semibold disabled:opacity-50"
                    >
                      <Megaphone className="w-4 h-4" />
                      <span>Call Next Token</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Upcoming Waiting List */}
            <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold">Next in Queue</h2>
                {assignedQueue && queueWaitingTokens.length > 0 && !currentCustomer && (
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() =>
                      callNextCustomer(authorizedOrgId, assignedQueue.id, assignedCounter?.id)
                    }
                    className="text-xs font-semibold text-[#007BFF] dark:text-[#00C9E8] hover:underline"
                  >
                    Call Next
                  </button>
                )}
              </div>
              <div className="divide-y divide-[#DCE4EE] dark:divide-[#26394D]">
                {queueWaitingTokens.slice(0, 6).map((tok) => (
                  <div key={tok.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <span className="font-mono-tabular font-bold text-[#007BFF] dark:text-[#00C9E8]">
                        {tok.tokenCode}
                      </span>
                      <span className="mx-2 text-[#475569] dark:text-[#9BAEC2]">·</span>
                      <span className="font-medium">{tok.customerName}</span>
                    </div>
                    <span className="font-mono-tabular text-[#475569] dark:text-[#9BAEC2]">
                      ~{tok.estimatedWaitMin}m
                    </span>
                  </div>
                ))}
                {queueWaitingTokens.length === 0 && (
                  <div className="py-8 text-center text-xs text-[#475569] dark:text-[#9BAEC2]">
                    Queue is currently clear.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'queue' && (
        <div className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 overflow-x-auto">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="font-display text-base font-semibold">
              {assignedService?.name || 'Service'} Waiting Queue
            </h2>
            {assignedQueue && (
              <button
                type="button"
                disabled={actionBusy || queueWaitingTokens.length === 0}
                onClick={() =>
                  callNextCustomer(authorizedOrgId, assignedQueue.id, assignedCounter?.id)
                }
                className="px-4 py-2 rounded-xl bg-[#007BFF] hover:bg-[#0069D9] text-white text-xs font-semibold disabled:opacity-50"
              >
                Call Next Token
              </button>
            )}
          </div>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#DCE4EE] dark:border-[#26394D] text-[#475569] dark:text-[#9BAEC2]">
                <th className="pb-3 font-medium">Token</th>
                <th className="pb-3 font-medium">Customer</th>
                <th className="pb-3 font-medium">Position</th>
                <th className="pb-3 font-medium">Est. Wait</th>
                <th className="pb-3 font-medium">Status</th>
                <th className="pb-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE4EE] dark:divide-[#26394D]/60">
              {orgTokens.map((t) => (
                <tr key={t.id}>
                  <td className="py-3 font-mono-tabular font-semibold text-[#007BFF] dark:text-[#00C9E8]">
                    {t.tokenCode}
                  </td>
                  <td className="py-3">{t.customerName}</td>
                  <td className="py-3 font-mono-tabular">#{t.position}</td>
                  <td className="py-3 font-mono-tabular">{t.estimatedWaitMin}m</td>
                  <td className="py-3">
                    <StatusBadge status={t.status} />
                  </td>
                  <td className="py-3 text-right space-x-2">
                    {t.status === 'Waiting' && (
                      <button
                        type="button"
                        onClick={() => updateTokenStatus(t.id, 'Called')}
                        className="text-xs text-[#007BFF] dark:text-[#00C9E8] hover:underline font-medium"
                      >
                        Call
                      </button>
                    )}
                    {(t.status === 'Called' || t.status === 'Serving') && (
                      <button
                        type="button"
                        onClick={() => updateTokenStatus(t.id, 'Completed')}
                        className="text-xs text-[#17A2A8] dark:text-[#36D6B0] hover:underline font-medium"
                      >
                        Complete
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'qr' && (
        <form
          onSubmit={handleQrVerify}
          className="max-w-lg rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <QrCode className="w-5 h-5 text-[#00C9E8]" />
            <h2 className="font-display text-base font-semibold">QR Token Check-In Scanner</h2>
          </div>
          <p className="text-xs text-[#475569] dark:text-[#9BAEC2] leading-relaxed">
            Scan a customer&apos;s digital QR pass or enter their token code (for example `MED-105`) to check them in and start service at {assignedCounter?.name || 'your counter'}.
          </p>
          <input
            type="text"
            required
            value={qrInput}
            onChange={(e) => setQrInput(e.target.value)}
            placeholder="e.g. MED-105 or QUEUELESS|MED-105|tok_med_105"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] font-mono-tabular text-sm"
          />
          <button
            type="submit"
            disabled={actionBusy}
            className="px-4 py-2.5 rounded-xl bg-[#007BFF] hover:bg-[#0069D9] text-white text-sm font-semibold"
          >
            Verify &amp; Start Service
          </button>
          {qrFeedback && (
            <div className="rounded-xl bg-[#EDF1F7] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] p-3 text-xs">
              {qrFeedback}
            </div>
          )}
        </form>
      )}

      {activeTab === 'history' && (
        <div className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 overflow-x-auto">
          <h2 className="font-display text-base font-semibold mb-4">Daily Service Event Log</h2>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#DCE4EE] dark:border-[#26394D] text-[#475569] dark:text-[#9BAEC2]">
                <th className="pb-3 font-medium">Time</th>
                <th className="pb-3 font-medium">Token</th>
                <th className="pb-3 font-medium">Action</th>
                <th className="pb-3 font-medium">Wait</th>
                <th className="pb-3 font-medium">Service Duration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE4EE] dark:divide-[#26394D]/60">
              {staffHistory.map((ev) => (
                <tr key={ev.id}>
                  <td className="py-2.5 font-mono-tabular text-[#475569] dark:text-[#9BAEC2]">
                    {new Date(ev.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </td>
                  <td className="py-2.5 font-mono-tabular font-semibold">{ev.tokenCode}</td>
                  <td className="py-2.5">{ev.eventType}</td>
                  <td className="py-2.5 font-mono-tabular">{ev.waitDurationMin}m</td>
                  <td className="py-2.5 font-mono-tabular">{ev.serviceDurationMin}m</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'profile' && (
        <div className="max-w-xl space-y-6">
          <div className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 space-y-3 text-sm">
            <h2 className="font-display text-base font-semibold">Staff Authorization Profile</h2>
            <div className="flex justify-between py-2 border-b border-[#DCE4EE] dark:border-[#26394D]">
              <span className="text-[#475569] dark:text-[#9BAEC2]">Operator</span>
              <span className="font-semibold">{user?.displayName}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-[#DCE4EE] dark:border-[#26394D]">
              <span className="text-[#475569] dark:text-[#9BAEC2]">Email</span>
              <span className="font-mono-tabular text-xs">{user?.email}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-[#DCE4EE] dark:border-[#26394D]">
              <span className="text-[#475569] dark:text-[#9BAEC2]">Organization</span>
              <span className="font-semibold">{org?.name || 'Unassigned'}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-[#DCE4EE] dark:border-[#26394D]">
              <span className="text-[#475569] dark:text-[#9BAEC2]">Assigned Counter</span>
              <span className="font-mono-tabular font-semibold">{assignedCounter?.name || 'Not assigned'}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-[#475569] dark:text-[#9BAEC2]">Assigned Service</span>
              <span className="font-semibold">{assignedService?.name || 'Not assigned'}</span>
            </div>
          </div>

          <form
            onSubmit={handleSaveProfile}
            className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 space-y-4"
          >
            <h2 className="font-display text-base font-semibold">Update Operator Profile</h2>
            {profileError && (
              <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-400">
                {profileError}
              </div>
            )}
            <div>
              <label className="block text-xs text-[#475569] dark:text-[#9BAEC2] mb-1">Display Name</label>
              <input
                type="text"
                required
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] text-sm"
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
    </DashboardLayout>
  );
}
