import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createInitialDemoSandbox, DemoSandboxData } from '../data/demoSeed';
import { predictQueueWaitTime } from '../prediction/engine';
import { getSupabaseClient } from '../supabase/client';
import {
  callNextTokenSupabaseTx,
  createOrganizationSupabaseTx,
  fetchCustomerTokens,
  fetchOrganizations,
  fetchOrgOperations,
  fetchOrgSubcollections,
  fetchOrgTokens,
  fetchUserNotifications,
  joinQueueSupabaseTx,
  markNotificationsReadSupabase,
  seedSampleOrgSupabaseTx,
  subscribeSupabaseRealtime,
  updateTokenStatusSupabaseTx,
} from '../supabase/supabaseService';
import {
  AppNotification,
  Branch,
  Counter,
  Organization,
  PredictionOutput,
  PredictionRecord,
  QueueState,
  QueueToken,
  ServiceEvent,
  ServiceItem,
  StaffMember,
  TokenStatus,
} from '../types/queueless';
import { useAuth } from './AuthContext';

interface QueueDataContextValue extends DemoSandboxData {
  dataMode: 'supabase' | 'demo_sandbox';
  activeOrgId: string;
  setActiveOrgId: (id: string) => void;
  loading: boolean;
  lastUpdated: string;
  actionBusy: boolean;
  actionError: string | null;
  clearActionError: () => void;
  joinQueue: (orgId: string, serviceId: string) => Promise<QueueToken | null>;
  callNextCustomer: (orgId: string, queueId: string, counterId?: string) => Promise<void>;
  updateTokenStatus: (
    tokenId: string,
    status: TokenStatus,
    opts?: { skipReason?: string; targetQueueId?: string }
  ) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  resetDemoSandbox: () => Promise<void>;
  refreshDemoSandbox: () => Promise<void>;
  createOrganization: (params: {
    name: string;
    category: Organization['category'];
    city: string;
    address: string;
  }) => Promise<string>;
  seedSupabaseSampleOrg: () => Promise<void>;
  runPrediction: (params: {
    orgId: string;
    serviceId: string;
    queueId: string;
    customersAhead: number;
    avgServiceDurationMin: number;
    activeCounters: number;
    hourOfDay?: number;
  }) => Promise<PredictionOutput>;
}

const QueueDataContext = createContext<QueueDataContextValue | null>(null);

export function QueueDataProvider({ children }: { children: React.ReactNode }) {
  const { user, authReady } = useAuth();
  const isSupabaseUser = Boolean(authReady && user && user.authMode === 'supabase');
  const dataMode: 'supabase' | 'demo_sandbox' = isSupabaseUser ? 'supabase' : 'demo_sandbox';

  const [sandbox, setSandbox] = useState<DemoSandboxData>(() => createInitialDemoSandbox());
  const [sbOrgs, setSbOrgs] = useState<Organization[]>([]);
  const [sbBranches, setSbBranches] = useState<Branch[]>([]);
  const [sbServices, setSbServices] = useState<ServiceItem[]>([]);
  const [sbCounters, setSbCounters] = useState<Counter[]>([]);
  const [sbStaff, setSbStaff] = useState<StaffMember[]>([]);
  const [sbQueues, setSbQueues] = useState<QueueState[]>([]);
  const [sbCustomerTokens, setSbCustomerTokens] = useState<QueueToken[]>([]);
  const [sbOrgTokens, setSbOrgTokens] = useState<QueueToken[]>([]);
  const [sbEvents, setSbEvents] = useState<ServiceEvent[]>([]);
  const [sbPredictions, setSbPredictions] = useState<PredictionRecord[]>([]);
  const [sbNotifications, setSbNotifications] = useState<AppNotification[]>([]);

  const [activeOrgId, setActiveOrgId] = useState<string>('org_meridian_health');
  const [loading, setLoading] = useState<boolean>(false);
  const [lastUpdated, setLastUpdated] = useState<string>(() => new Date().toISOString());
  const [actionBusy, setActionBusy] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refreshDemoSandbox = useCallback(async () => {
    try {
      const res = await fetch('/api/demo/state');
      if (res.ok) {
        const next: DemoSandboxData = await res.json();
        setSandbox(next);
        setLastUpdated(new Date().toISOString());
      }
    } catch {
      // Keep local snapshot if offline
    }
  }, []);

  const syncSupabaseAll = useCallback(
    async (explicitOrgId?: string) => {
      if (!isSupabaseUser || !user) return;
      const supabase = await getSupabaseClient();
      if (!supabase) return;

      try {
        const [orgs, custTokens, notifs] = await Promise.all([
          fetchOrganizations(supabase),
          fetchCustomerTokens(supabase, user.uid),
          fetchUserNotifications(supabase, user.uid),
        ]);

        setSbOrgs(orgs);
        setSbCustomerTokens(custTokens);
        setSbNotifications(notifs);

        const targetOrgId =
          explicitOrgId && orgs.some((o) => o.id === explicitOrgId)
            ? explicitOrgId
            : orgs.some((o) => o.id === activeOrgId)
              ? activeOrgId
              : orgs[0]?.id || '';

        if (targetOrgId && targetOrgId !== activeOrgId) {
          setActiveOrgId(targetOrgId);
        }

        if (targetOrgId) {
          const activeOrg = orgs.find((o) => o.id === targetOrgId);
          const sub = await fetchOrgSubcollections(supabase, targetOrgId);
          setSbBranches(sub.branches);
          setSbServices(sub.services);
          setSbQueues(sub.queues);

          const isPrivilegedForOrg =
            user.role === 'platform_admin' ||
            activeOrg?.ownerId === user.uid ||
            user.orgId === targetOrgId;

          if (isPrivilegedForOrg) {
            const [ops, orgToks] = await Promise.all([
              fetchOrgOperations(supabase, targetOrgId),
              fetchOrgTokens(supabase, targetOrgId),
            ]);
            setSbCounters(ops.counters);
            setSbStaff(ops.staff);
            setSbEvents(ops.events);
            setSbPredictions(ops.predictions);
            setSbOrgTokens(orgToks);
          } else {
            setSbCounters([]);
            setSbStaff([]);
            setSbEvents([]);
            setSbPredictions([]);
            setSbOrgTokens([]);
          }
        } else {
          setSbBranches([]);
          setSbServices([]);
          setSbQueues([]);
          setSbCounters([]);
          setSbStaff([]);
          setSbEvents([]);
          setSbPredictions([]);
          setSbOrgTokens([]);
        }

        setLastUpdated(new Date().toISOString());
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed loading Supabase data.';
        setActionError(message);
      } finally {
        setLoading(false);
      }
    },
    [isSupabaseUser, user, activeOrgId]
  );

  // Poll demo sandbox gently when in demo_sandbox mode so cross-role updates stay live
  useEffect(() => {
    if (dataMode !== 'demo_sandbox') return;
    refreshDemoSandbox();
    const timer = setInterval(refreshDemoSandbox, 4000);
    return () => clearInterval(timer);
  }, [dataMode, refreshDemoSandbox]);

  // Real-time Supabase Postgres + Realtime subscriptions when signed in with Supabase
  useEffect(() => {
    if (!isSupabaseUser || !user) return;
    let active = true;
    let cleanupRealtime = () => {};

    setLoading(true);
    syncSupabaseAll();

    (async () => {
      const supabase = await getSupabaseClient();
      if (!active || !supabase) return;

      cleanupRealtime = subscribeSupabaseRealtime(supabase, {
        userId: user.uid,
        orgId: activeOrgId,
        onSync: () => {
          if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
          syncTimerRef.current = setTimeout(() => {
            syncSupabaseAll();
          }, 180);
        },
      });
    })();

    return () => {
      active = false;
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
      cleanupRealtime();
    };
  }, [isSupabaseUser, user?.uid, activeOrgId, syncSupabaseAll]);

  const mergedSbTokens = React.useMemo(() => {
    const map = new Map<string, QueueToken>();
    for (const t of sbCustomerTokens) map.set(t.id, t);
    for (const t of sbOrgTokens) map.set(t.id, t);
    return Array.from(map.values()).sort((a, b) => a.ticketNumber - b.ticketNumber);
  }, [sbCustomerTokens, sbOrgTokens]);

  const organizations = dataMode === 'supabase' ? sbOrgs : sandbox.organizations;
  const branches = dataMode === 'supabase' ? sbBranches : sandbox.branches;
  const services = dataMode === 'supabase' ? sbServices : sandbox.services;
  const counters = dataMode === 'supabase' ? sbCounters : sandbox.counters;
  const staff = dataMode === 'supabase' ? sbStaff : sandbox.staff;
  const queues = dataMode === 'supabase' ? sbQueues : sandbox.queues;
  const tokens = dataMode === 'supabase' ? mergedSbTokens : sandbox.tokens;
  const serviceEvents = dataMode === 'supabase' ? sbEvents : sandbox.serviceEvents;
  const predictionRecords = dataMode === 'supabase' ? sbPredictions : sandbox.predictionRecords;
  const notifications = dataMode === 'supabase' ? sbNotifications : sandbox.notifications;

  const joinQueue = async (orgId: string, serviceId: string): Promise<QueueToken | null> => {
    setActionError(null);
    setActionBusy(true);
    try {
      if (dataMode === 'supabase' && user) {
        const supabase = await getSupabaseClient();
        if (!supabase) throw new Error('Supabase client is not initialized.');
        const token = await joinQueueSupabaseTx(supabase, orgId, serviceId);
        await syncSupabaseAll(orgId);
        return token;
      }

      const res = await fetch('/api/demo/join-queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orgId,
          serviceId,
          customerUid: user?.uid || 'demo_customer',
          customerName: user?.displayName || 'Alex Rivera',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to join queue.');
      setSandbox(data.state);
      setLastUpdated(new Date().toISOString());
      return data.token;
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to join queue.');
      return null;
    } finally {
      setActionBusy(false);
    }
  };

  const callNextCustomer = async (orgId: string, queueId: string, counterId?: string) => {
    setActionError(null);
    setActionBusy(true);
    try {
      if (dataMode === 'supabase' && user) {
        const supabase = await getSupabaseClient();
        if (!supabase) throw new Error('Supabase client is not initialized.');
        await callNextTokenSupabaseTx(supabase, orgId, queueId, counterId);
        await syncSupabaseAll(orgId);
        return;
      }

      const res = await fetch('/api/demo/call-next', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orgId,
          queueId,
          counterId,
          staffUid: user?.uid || 'demo_staff',
          staffName: user?.displayName || 'Staff Operator',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No waiting tokens found.');
      setSandbox(data.state);
      setLastUpdated(new Date().toISOString());
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to call next token.');
    } finally {
      setActionBusy(false);
    }
  };

  const updateTokenStatus = async (
    tokenId: string,
    status: TokenStatus,
    opts?: { skipReason?: string; targetQueueId?: string }
  ) => {
    setActionError(null);
    setActionBusy(true);
    try {
      if (dataMode === 'supabase' && user) {
        const supabase = await getSupabaseClient();
        if (!supabase) throw new Error('Supabase client is not initialized.');
        await updateTokenStatusSupabaseTx(supabase, {
          tokenId,
          status,
          skipReason: opts?.skipReason,
          targetQueueId: opts?.targetQueueId,
        });
        await syncSupabaseAll();
        return;
      }

      const res = await fetch('/api/demo/update-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tokenId,
          status,
          skipReason: opts?.skipReason,
          targetQueueId: opts?.targetQueueId,
          staffUid: user?.uid,
          staffName: user?.displayName,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update token.');
      setSandbox(data.state);
      setLastUpdated(new Date().toISOString());
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update token.');
    } finally {
      setActionBusy(false);
    }
  };

  const markAllNotificationsRead = async () => {
    if (dataMode === 'supabase' && user) {
      const supabase = await getSupabaseClient();
      if (!supabase) return;
      await markNotificationsReadSupabase(supabase, user.uid);
      await syncSupabaseAll();
      return;
    }
    const res = await fetch('/api/demo/notifications/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: user?.uid }),
    });
    if (res.ok) {
      const data = await res.json();
      setSandbox((prev) => ({ ...prev, notifications: data.notifications }));
    }
  };

  const resetDemoSandbox = async () => {
    setActionBusy(true);
    try {
      const res = await fetch('/api/demo/reset', { method: 'POST' });
      if (res.ok) {
        const next: DemoSandboxData = await res.json();
        setSandbox(next);
        setLastUpdated(new Date().toISOString());
      }
    } finally {
      setActionBusy(false);
    }
  };

  const createOrganization = async (params: {
    name: string;
    category: Organization['category'];
    city: string;
    address: string;
  }): Promise<string> => {
    if (dataMode === 'supabase' && user) {
      const supabase = await getSupabaseClient();
      if (!supabase) throw new Error('Supabase client is not initialized.');
      const id = await createOrganizationSupabaseTx(supabase, params);
      setActiveOrgId(id);
      await syncSupabaseAll(id);
      return id;
    }
    const id = `org_${Date.now()}`;
    const now = new Date().toISOString();
    const newOrg: Organization = {
      id,
      name: params.name,
      category: params.category,
      city: params.city,
      address: params.address,
      ownerId: user?.uid || 'demo_org_admin',
      activeCounters: 2,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    setSandbox((prev) => ({ ...prev, organizations: [newOrg, ...prev.organizations] }));
    setActiveOrgId(id);
    return id;
  };

  const seedSupabaseSampleOrg = async () => {
    if (dataMode !== 'supabase' || !user) return;
    setActionError(null);
    setActionBusy(true);
    try {
      const supabase = await getSupabaseClient();
      if (!supabase) throw new Error('Supabase client is not initialized.');
      const orgId = await seedSampleOrgSupabaseTx(supabase);
      setActiveOrgId(orgId);
      await syncSupabaseAll(orgId);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed seeding sample organization.');
    } finally {
      setActionBusy(false);
    }
  };

  const runPrediction = async (params: {
    orgId: string;
    serviceId: string;
    queueId: string;
    customersAhead: number;
    avgServiceDurationMin: number;
    activeCounters: number;
    hourOfDay?: number;
  }): Promise<PredictionOutput> => {
    try {
      const res = await fetch('/api/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...params,
          historicalEvents: serviceEvents,
          recentPredictions: predictionRecords,
        }),
      });
      if (res.ok) return await res.json();
    } catch {
      // Fallback to local engine
    }
    return predictQueueWaitTime({
      ...params,
      historicalEvents: serviceEvents,
      recentPredictions: predictionRecords,
    });
  };

  return (
    <QueueDataContext.Provider
      value={{
        dataMode,
        activeOrgId,
        setActiveOrgId,
        organizations,
        branches,
        services,
        counters,
        staff,
        queues,
        tokens,
        serviceEvents,
        predictionRecords,
        notifications,
        loading,
        lastUpdated,
        actionBusy,
        actionError,
        clearActionError: () => setActionError(null),
        joinQueue,
        callNextCustomer,
        updateTokenStatus,
        markAllNotificationsRead,
        resetDemoSandbox,
        refreshDemoSandbox,
        createOrganization,
        seedSupabaseSampleOrg,
        runPrediction,
      }}
    >
      {children}
    </QueueDataContext.Provider>
  );
}

export function useQueueData(): QueueDataContextValue {
  const ctx = useContext(QueueDataContext);
  if (!ctx) throw new Error('useQueueData must be used within QueueDataProvider');
  return ctx;
}
