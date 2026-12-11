import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { predictQueueWaitTime } from '../prediction/engine';
import { getSupabaseClient } from '../supabase/client';
import {
  assignStaffByEmailSupabaseTx,
  callNextTokenSupabaseTx,
  createCounterSupabase,
  createOrganizationSupabaseTx,
  createServiceSupabaseTx,
  deleteCounterSupabase,
  deleteCustomerHistoryTokenSupabase,
  deleteNotificationSupabase,
  deleteOrganizationSupabase,
  deleteServiceSupabase,
  fetchCustomerTokens,
  fetchDirectorySubcollections,
  fetchOrgOperations,
  fetchOrgTokens,
  fetchOrganizations,
  fetchPublicLandingSnapshot,
  fetchUserNotifications,
  isSchemaMissingError,
  joinQueueSupabaseTx,
  markNotificationsReadSupabase,
  removeStaffMemberSupabase,
  submitContactInquirySupabase,
  subscribeSupabaseRealtime,
  updateCounterStatusSupabase,
  updateOrganizationSupabase,
  updateTokenStatusSupabaseTx,
} from '../supabase/supabaseService';
import {
  AppNotification,
  Branch,
  Counter,
  CounterStatus,
  Organization,
  PredictionOutput,
  PredictionRecord,
  PublicLandingSnapshot,
  QueueState,
  QueueToken,
  ServiceEvent,
  ServiceItem,
  StaffMember,
  TokenStatus,
} from '../types/queueless';
import { useAuth } from './AuthContext';

interface QueueDataContextValue {
  activeOrgId: string;
  setActiveOrgId: (id: string) => void;
  publicSnapshot: PublicLandingSnapshot | null;
  schemaMissing: boolean;
  organizations: Organization[];
  branches: Branch[];
  services: ServiceItem[];
  counters: Counter[];
  staff: StaffMember[];
  queues: QueueState[];
  tokens: QueueToken[];
  serviceEvents: ServiceEvent[];
  predictionRecords: PredictionRecord[];
  notifications: AppNotification[];
  loading: boolean;
  lastUpdated: string;
  actionBusy: boolean;
  actionError: string | null;
  actionNotice: string | null;
  clearActionError: () => void;
  clearActionNotice: () => void;
  refreshData: () => Promise<void>;
  joinQueue: (orgId: string, serviceId: string) => Promise<QueueToken | null>;
  callNextCustomer: (orgId: string, queueId: string, counterId?: string) => Promise<void>;
  updateTokenStatus: (
    tokenId: string,
    status: TokenStatus,
    opts?: { skipReason?: string; targetQueueId?: string }
  ) => Promise<void>;
  deleteHistoryToken: (tokenId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  deleteNotification: (notificationId: string) => Promise<void>;
  createOrganization: (params: {
    name: string;
    category: Organization['category'];
    city: string;
    address: string;
  }) => Promise<string>;
  updateOrganization: (
    orgId: string,
    updates: {
      name: string;
      category: Organization['category'];
      city: string;
      address: string;
    }
  ) => Promise<void>;
  deleteOrganization: (orgId: string) => Promise<void>;
  createService: (params: {
    orgId: string;
    name: string;
    category: string;
    prefix: string;
    avgDurationMin: number;
    activeCounters: number;
  }) => Promise<string>;
  deleteService: (serviceId: string) => Promise<void>;
  createCounter: (params: {
    orgId: string;
    branchId: string;
    serviceId: string;
    name: string;
  }) => Promise<void>;
  updateCounterStatus: (counterId: string, status: CounterStatus) => Promise<void>;
  deleteCounter: (counterId: string) => Promise<void>;
  assignStaffByEmail: (params: {
    orgId: string;
    email: string;
    counterId?: string;
    serviceId?: string;
  }) => Promise<void>;
  removeStaffMember: (orgId: string, uid: string) => Promise<void>;
  submitContactInquiry: (params: { email: string; message: string }) => Promise<void>;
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
  const { user, authReady, refreshUserProfile } = useAuth();
  const isAuthenticated = Boolean(authReady && user);

  const [publicSnapshot, setPublicSnapshot] = useState<PublicLandingSnapshot | null>(null);
  const [schemaMissing, setSchemaMissing] = useState(false);

  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [counters, setCounters] = useState<Counter[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [queues, setQueues] = useState<QueueState[]>([]);
  const [customerTokens, setCustomerTokens] = useState<QueueToken[]>([]);
  const [orgTokens, setOrgTokens] = useState<QueueToken[]>([]);
  const [serviceEvents, setServiceEvents] = useState<ServiceEvent[]>([]);
  const [predictionRecords, setPredictionRecords] = useState<PredictionRecord[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const [activeOrgId, setActiveOrgId] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [lastUpdated, setLastUpdated] = useState<string>(() => new Date().toISOString());
  const [actionBusy, setActionBusy] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadPublicSnapshot = useCallback(async () => {
    const supabase = await getSupabaseClient();
    if (!supabase) return;
    try {
      const { snapshot, schemaMissing: missing } = await fetchPublicLandingSnapshot(supabase);
      if (missing) {
        setSchemaMissing(true);
      } else {
        setSchemaMissing(false);
        if (snapshot) setPublicSnapshot(snapshot);
      }
    } catch {
      // Preserve last snapshot if offline
    }
  }, []);

  const syncSupabaseAll = useCallback(
    async (explicitOrgId?: string) => {
      await loadPublicSnapshot();

      if (!isAuthenticated || !user) {
        setOrganizations([]);
        setBranches([]);
        setServices([]);
        setCounters([]);
        setStaff([]);
        setQueues([]);
        setCustomerTokens([]);
        setOrgTokens([]);
        setServiceEvents([]);
        setPredictionRecords([]);
        setNotifications([]);
        setLoading(false);
        return;
      }

      const supabase = await getSupabaseClient();
      if (!supabase) {
        setLoading(false);
        return;
      }

      try {
        const [orgs, dir, custTokens, notifs] = await Promise.all([
          fetchOrganizations(supabase),
          fetchDirectorySubcollections(supabase),
          fetchCustomerTokens(supabase, user.uid),
          fetchUserNotifications(supabase, user.uid),
        ]);

        setSchemaMissing(false);
        setOrganizations(orgs);
        setBranches(dir.branches);
        setServices(dir.services);
        setQueues(dir.queues);
        setCustomerTokens(custTokens);
        setNotifications(notifs);

        const preferredOrgId =
          explicitOrgId && orgs.some((o) => o.id === explicitOrgId)
            ? explicitOrgId
            : user.orgId && orgs.some((o) => o.id === user.orgId)
              ? user.orgId
              : activeOrgId && orgs.some((o) => o.id === activeOrgId)
                ? activeOrgId
                : orgs[0]?.id || '';

        if (preferredOrgId !== activeOrgId) {
          setActiveOrgId(preferredOrgId);
        }

        if (preferredOrgId) {
          const activeOrg = orgs.find((o) => o.id === preferredOrgId);
          const isPrivilegedForOrg =
            user.role === 'platform_admin' ||
            activeOrg?.ownerId === user.uid ||
            user.orgId === preferredOrgId;

          if (isPrivilegedForOrg) {
            const [ops, oTokens] = await Promise.all([
              fetchOrgOperations(supabase, preferredOrgId),
              fetchOrgTokens(supabase, preferredOrgId),
            ]);
            setCounters(ops.counters);
            setStaff(ops.staff);
            setServiceEvents(ops.events);
            setPredictionRecords(ops.predictions);
            setOrgTokens(oTokens);
          } else {
            setCounters([]);
            setStaff([]);
            setServiceEvents([]);
            setPredictionRecords([]);
            setOrgTokens([]);
          }
        } else {
          setCounters([]);
          setStaff([]);
          setServiceEvents([]);
          setPredictionRecords([]);
          setOrgTokens([]);
        }

        setLastUpdated(new Date().toISOString());
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed loading Supabase data.';
        if (isSchemaMissingError(message)) {
          setSchemaMissing(true);
        }
        setActionError(message);
      } finally {
        setLoading(false);
      }
    },
    [isAuthenticated, user, activeOrgId, loadPublicSnapshot]
  );

  // Fetch public snapshot for landing page visitors
  useEffect(() => {
    loadPublicSnapshot();
  }, [loadPublicSnapshot]);

  // Real-time Supabase Postgres + Realtime subscriptions when signed in
  useEffect(() => {
    if (!isAuthenticated || !user) {
      syncSupabaseAll();
      return;
    }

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
  }, [isAuthenticated, user?.uid, activeOrgId, syncSupabaseAll]);

  const tokens = React.useMemo(() => {
    const map = new Map<string, QueueToken>();
    for (const t of customerTokens) map.set(t.id, t);
    for (const t of orgTokens) map.set(t.id, t);
    return Array.from(map.values()).sort((a, b) => a.ticketNumber - b.ticketNumber);
  }, [customerTokens, orgTokens]);

  const requireAuthSupabase = async () => {
    if (!user) throw new Error('Authentication required. Please sign in first.');
    const supabase = await getSupabaseClient();
    if (!supabase) throw new Error('Supabase client is not initialized.');
    return supabase;
  };

  const joinQueue = async (orgId: string, serviceId: string): Promise<QueueToken | null> => {
    setActionError(null);
    setActionNotice(null);
    setActionBusy(true);
    try {
      const supabase = await requireAuthSupabase();
      const token = await joinQueueSupabaseTx(supabase, orgId, serviceId);
      setActionNotice(`Issued digital token ${token.tokenCode} (Position #${token.position}).`);
      await syncSupabaseAll(orgId);
      return token;
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to join queue.');
      return null;
    } finally {
      setActionBusy(false);
    }
  };

  const callNextCustomer = async (orgId: string, queueId: string, counterId?: string) => {
    setActionError(null);
    setActionNotice(null);
    setActionBusy(true);
    try {
      const supabase = await requireAuthSupabase();
      const called = await callNextTokenSupabaseTx(supabase, orgId, queueId, counterId);
      setActionNotice(`Called token ${called.tokenCode} (${called.customerName}).`);
      await syncSupabaseAll(orgId);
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
    setActionNotice(null);
    setActionBusy(true);
    try {
      const supabase = await requireAuthSupabase();
      const updated = await updateTokenStatusSupabaseTx(supabase, {
        tokenId,
        status,
        skipReason: opts?.skipReason,
        targetQueueId: opts?.targetQueueId,
      });
      setActionNotice(
        opts?.targetQueueId
          ? `Token ${updated.tokenCode} transferred to ${updated.serviceName}.`
          : `Token ${updated.tokenCode} marked ${updated.status}.`
      );
      await syncSupabaseAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update token.');
    } finally {
      setActionBusy(false);
    }
  };

  const deleteHistoryToken = async (tokenId: string) => {
    setActionError(null);
    setActionNotice(null);
    setActionBusy(true);
    try {
      const supabase = await requireAuthSupabase();
      await deleteCustomerHistoryTokenSupabase(supabase, tokenId);
      setActionNotice('History record deleted.');
      await syncSupabaseAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to delete record.');
    } finally {
      setActionBusy(false);
    }
  };

  const markAllNotificationsRead = async () => {
    if (!user) return;
    try {
      const supabase = await requireAuthSupabase();
      await markNotificationsReadSupabase(supabase, user.uid);
      await syncSupabaseAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed updating notifications.');
    }
  };

  const deleteNotification = async (notificationId: string) => {
    setActionError(null);
    try {
      const supabase = await requireAuthSupabase();
      await deleteNotificationSupabase(supabase, notificationId);
      await syncSupabaseAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed deleting notification.');
    }
  };

  const createOrganization = async (params: {
    name: string;
    category: Organization['category'];
    city: string;
    address: string;
  }): Promise<string> => {
    setActionError(null);
    setActionNotice(null);
    setActionBusy(true);
    try {
      const supabase = await requireAuthSupabase();
      const id = await createOrganizationSupabaseTx(supabase, params);
      setActiveOrgId(id);
      await refreshUserProfile();
      await syncSupabaseAll(id);
      setActionNotice(`Organization "${params.name}" created in Supabase PostgreSQL.`);
      return id;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed creating organization.';
      setActionError(msg);
      throw new Error(msg);
    } finally {
      setActionBusy(false);
    }
  };

  const updateOrganization = async (
    orgId: string,
    updates: { name: string; category: Organization['category']; city: string; address: string }
  ) => {
    setActionError(null);
    setActionNotice(null);
    setActionBusy(true);
    try {
      const supabase = await requireAuthSupabase();
      await updateOrganizationSupabase(supabase, orgId, updates);
      await syncSupabaseAll(orgId);
      setActionNotice(`Updated "${updates.name}".`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed updating organization.';
      setActionError(msg);
      throw new Error(msg);
    } finally {
      setActionBusy(false);
    }
  };

  const deleteOrganization = async (orgId: string) => {
    setActionError(null);
    setActionNotice(null);
    setActionBusy(true);
    try {
      const supabase = await requireAuthSupabase();
      await deleteOrganizationSupabase(supabase, orgId);
      setActiveOrgId('');
      await refreshUserProfile();
      await syncSupabaseAll();
      setActionNotice('Organization deleted from Supabase PostgreSQL.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed deleting organization.';
      setActionError(msg);
      throw new Error(msg);
    } finally {
      setActionBusy(false);
    }
  };

  const createService = async (params: {
    orgId: string;
    name: string;
    category: string;
    prefix: string;
    avgDurationMin: number;
    activeCounters: number;
  }): Promise<string> => {
    setActionError(null);
    setActionNotice(null);
    setActionBusy(true);
    try {
      const supabase = await requireAuthSupabase();
      const svcId = await createServiceSupabaseTx(supabase, params);
      await syncSupabaseAll(params.orgId);
      setActionNotice(`Service "${params.name}" and live queue created.`);
      return svcId;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed creating service.';
      setActionError(msg);
      throw new Error(msg);
    } finally {
      setActionBusy(false);
    }
  };

  const deleteService = async (serviceId: string) => {
    setActionError(null);
    setActionNotice(null);
    setActionBusy(true);
    try {
      const supabase = await requireAuthSupabase();
      await deleteServiceSupabase(supabase, serviceId);
      await syncSupabaseAll();
      setActionNotice('Service deleted.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed deleting service.');
    } finally {
      setActionBusy(false);
    }
  };

  const createCounter = async (params: {
    orgId: string;
    branchId: string;
    serviceId: string;
    name: string;
  }) => {
    setActionError(null);
    setActionNotice(null);
    setActionBusy(true);
    try {
      const supabase = await requireAuthSupabase();
      await createCounterSupabase(supabase, params);
      await syncSupabaseAll(params.orgId);
      setActionNotice(`Counter "${params.name}" added.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed creating counter.';
      setActionError(msg);
      throw new Error(msg);
    } finally {
      setActionBusy(false);
    }
  };

  const updateCounterStatus = async (counterId: string, status: CounterStatus) => {
    setActionError(null);
    setActionBusy(true);
    try {
      const supabase = await requireAuthSupabase();
      await updateCounterStatusSupabase(supabase, counterId, status);
      await syncSupabaseAll();
      setActionNotice(`Counter status set to ${status}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed updating counter status.');
    } finally {
      setActionBusy(false);
    }
  };

  const deleteCounter = async (counterId: string) => {
    setActionError(null);
    setActionBusy(true);
    try {
      const supabase = await requireAuthSupabase();
      await deleteCounterSupabase(supabase, counterId);
      await syncSupabaseAll();
      setActionNotice('Counter removed.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed removing counter.');
    } finally {
      setActionBusy(false);
    }
  };

  const assignStaffByEmail = async (params: {
    orgId: string;
    email: string;
    counterId?: string;
    serviceId?: string;
  }) => {
    setActionError(null);
    setActionNotice(null);
    setActionBusy(true);
    try {
      const supabase = await requireAuthSupabase();
      await assignStaffByEmailSupabaseTx(supabase, params);
      await syncSupabaseAll(params.orgId);
      setActionNotice(`Assigned ${params.email.trim().toLowerCase()} to staff roster.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed assigning staff member.';
      setActionError(msg);
      throw new Error(msg);
    } finally {
      setActionBusy(false);
    }
  };

  const removeStaffMember = async (orgId: string, uid: string) => {
    setActionError(null);
    setActionBusy(true);
    try {
      const supabase = await requireAuthSupabase();
      await removeStaffMemberSupabase(supabase, orgId, uid);
      await syncSupabaseAll(orgId);
      setActionNotice('Staff assignment removed.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed removing staff member.');
    } finally {
      setActionBusy(false);
    }
  };

  const submitContactInquiry = async (params: { email: string; message: string }) => {
    const supabase = await getSupabaseClient();
    if (!supabase) {
      throw new Error('Supabase client is not configured.');
    }
    await submitContactInquirySupabase(supabase, params);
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
      // Fallback to deterministic local calculation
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
        activeOrgId,
        setActiveOrgId,
        publicSnapshot,
        schemaMissing,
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
        actionNotice,
        clearActionError: () => setActionError(null),
        clearActionNotice: () => setActionNotice(null),
        refreshData: () => syncSupabaseAll(),
        joinQueue,
        callNextCustomer,
        updateTokenStatus,
        deleteHistoryToken,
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
        submitContactInquiry,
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
