import { SupabaseClient, User as SupabaseUser } from '@supabase/supabase-js';
import {
  AppNotification,
  BLUEPRINT_LIMITS,
  Branch,
  Counter,
  CounterStatus,
  Organization,
  PredictionRecord,
  PublicLandingSnapshot,
  QueueState,
  QueueToken,
  ServiceEvent,
  ServiceItem,
  StaffMember,
  TokenStatus,
  UserProfile,
  UserRole,
  clampText,
} from '../types/queueless';

export function isSchemaMissingError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes('could not find the table') ||
    lower.includes('could not find the function') ||
    lower.includes('schema cache') ||
    lower.includes('does not exist')
  );
}

function formatSupabaseDbError(err: { message?: string } | null | undefined, fallback: string): string {
  const msg = err?.message || fallback;
  if (isSchemaMissingError(msg)) {
    return 'Database schema is not initialized yet. Run supabase/migrations/001_queueless_schema.sql in your Supabase Dashboard -> SQL Editor.';
  }
  return msg;
}

function mapOrg(row: Record<string, unknown>): Organization {
  return {
    id: String(row.id),
    name: String(row.name),
    category: row.category as Organization['category'],
    city: String(row.city),
    address: String(row.address),
    ownerId: String(row.owner_id),
    activeCounters: Number(row.active_counters || 0),
    isActive: Boolean(row.is_active),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapBranch(row: Record<string, unknown>): Branch {
  return {
    id: String(row.id),
    orgId: String(row.org_id),
    name: String(row.name),
    city: String(row.city),
    address: String(row.address),
    isActive: Boolean(row.is_active),
    createdAt: String(row.created_at),
  };
}

function mapService(row: Record<string, unknown>): ServiceItem {
  return {
    id: String(row.id),
    orgId: String(row.org_id),
    branchId: String(row.branch_id),
    name: String(row.name),
    category: String(row.category),
    prefix: String(row.prefix),
    avgDurationMin: Number(row.avg_duration_min || 6),
    activeCounters: Number(row.active_counters || 1),
    isActive: Boolean(row.is_active),
    createdAt: String(row.created_at),
  };
}

function mapCounter(row: Record<string, unknown>): Counter {
  return {
    id: String(row.id),
    orgId: String(row.org_id),
    branchId: String(row.branch_id),
    name: String(row.name),
    serviceId: String(row.service_id),
    staffUid: row.staff_uid ? String(row.staff_uid) : undefined,
    staffName: row.staff_name ? String(row.staff_name) : undefined,
    status: row.status as Counter['status'],
    currentTokenId: row.current_token_id ? String(row.current_token_id) : undefined,
    updatedAt: String(row.updated_at),
  };
}

function mapStaff(row: Record<string, unknown>): StaffMember {
  return {
    uid: String(row.uid),
    orgId: String(row.org_id),
    branchId: String(row.branch_id),
    displayName: String(row.display_name),
    counterId: String(row.counter_id),
    serviceId: String(row.service_id),
    active: Boolean(row.active),
    servedCount: Number(row.served_count || 0),
    avgServiceMin: Number(row.avg_service_min || 0),
    updatedAt: String(row.updated_at),
  };
}

function mapQueue(row: Record<string, unknown>): QueueState {
  return {
    id: String(row.id),
    orgId: String(row.org_id),
    branchId: String(row.branch_id),
    serviceId: String(row.service_id),
    serviceName: String(row.service_name),
    currentServingNumber: Number(row.current_serving_number || 0),
    nextTicketNumber: Number(row.next_ticket_number || 1),
    waitingCount: Number(row.waiting_count || 0),
    activeCounters: Number(row.active_counters || 1),
    avgDurationMin: Number(row.avg_duration_min || 6),
    updatedAt: String(row.updated_at),
  };
}

export function mapToken(row: Record<string, unknown>): QueueToken {
  return {
    id: String(row.id),
    tokenCode: String(row.token_code),
    orgId: String(row.org_id),
    orgName: String(row.org_name),
    branchId: String(row.branch_id),
    branchName: String(row.branch_name),
    serviceId: String(row.service_id),
    serviceName: String(row.service_name),
    customerUid: String(row.customer_uid),
    customerName: String(row.customer_name),
    queueId: String(row.queue_id),
    ticketNumber: Number(row.ticket_number || 1),
    position: Number(row.position || 0),
    status: row.status as TokenStatus,
    estimatedWaitMin: Number(row.estimated_wait_min || 0),
    counterId: row.counter_id ? String(row.counter_id) : undefined,
    counterName: row.counter_name ? String(row.counter_name) : undefined,
    staffUid: row.staff_uid ? String(row.staff_uid) : undefined,
    skipReason: row.skip_reason ? String(row.skip_reason) : undefined,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapEvent(row: Record<string, unknown>): ServiceEvent {
  return {
    id: String(row.id),
    orgId: String(row.org_id),
    branchId: String(row.branch_id),
    serviceId: String(row.service_id),
    tokenId: String(row.token_id),
    tokenCode: String(row.token_code),
    staffUid: String(row.staff_uid),
    staffName: String(row.staff_name),
    eventType: row.event_type as ServiceEvent['eventType'],
    waitDurationMin: Number(row.wait_duration_min || 0),
    serviceDurationMin: Number(row.service_duration_min || 0),
    createdAt: String(row.created_at),
  };
}

function mapNotification(row: Record<string, unknown>): AppNotification {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    title: String(row.title),
    message: String(row.message),
    type: row.type as AppNotification['type'],
    tokenId: row.token_id ? String(row.token_id) : undefined,
    read: Boolean(row.read),
    createdAt: String(row.created_at),
  };
}

function mapPrediction(row: Record<string, unknown>): PredictionRecord {
  return {
    id: String(row.id),
    orgId: String(row.org_id),
    serviceId: String(row.service_id),
    queueId: String(row.queue_id),
    customersAhead: Number(row.customers_ahead || 0),
    activeCounters: Number(row.active_counters || 1),
    predictedWaitMin: Number(row.predicted_wait_min || 0),
    actualWaitMin:
      row.actual_wait_min !== null && row.actual_wait_min !== undefined
        ? Number(row.actual_wait_min)
        : undefined,
    modelVersion: String(row.model_version),
    anomalyFlag: Boolean(row.anomaly_flag),
    createdAt: String(row.created_at),
  };
}

export async function fetchPublicLandingSnapshot(
  supabase: SupabaseClient
): Promise<{ snapshot: PublicLandingSnapshot | null; schemaMissing: boolean }> {
  const { data, error } = await supabase.rpc('get_public_landing_snapshot');
  if (error) {
    return { snapshot: null, schemaMissing: isSchemaMissingError(error.message) };
  }
  return { snapshot: (data as PublicLandingSnapshot) || null, schemaMissing: false };
}

export async function submitContactInquirySupabase(
  supabase: SupabaseClient,
  params: { email: string; message: string }
): Promise<void> {
  const cleanEmail = params.email.trim().toLowerCase().slice(0, 200);
  const cleanMessage = params.message.trim().slice(0, 2000);
  const { error } = await supabase.from('contact_inquiries').insert({
    email: cleanEmail,
    message: cleanMessage,
    status: 'new',
  });
  if (error) {
    throw new Error(formatSupabaseDbError(error, 'Unable to submit contact inquiry.'));
  }
}

export async function fetchSupabaseUserProfile(
  supabase: SupabaseClient,
  sbUser: SupabaseUser
): Promise<UserProfile> {
  const { data: prof } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', sbUser.id)
    .maybeSingle();

  const { data: priv } = await supabase
    .from('user_private_info')
    .select('*')
    .eq('user_id', sbUser.id)
    .maybeSingle();

  const fallbackName = clampText(
    String(
      sbUser.user_metadata?.display_name ||
        sbUser.user_metadata?.full_name ||
        sbUser.email?.split('@')[0] ||
        'QUEUELESS User'
    ),
    BLUEPRINT_LIMITS.DISPLAY_NAME_MAX
  );

  const requestedRole = sbUser.user_metadata?.requested_role as UserRole | undefined;
  const fallbackRole: UserRole =
    sbUser.email === 'mallicktusar2007@gmail.com'
      ? 'platform_admin'
      : requestedRole && ['customer', 'org_admin', 'staff'].includes(requestedRole)
        ? requestedRole
        : 'customer';

  const now = new Date().toISOString();

  return {
    uid: sbUser.id,
    displayName: prof?.display_name ? String(prof.display_name) : fallbackName,
    email: priv?.email ? String(priv.email) : sbUser.email || '',
    phone: priv?.phone ? String(priv.phone) : '',
    emailVerified: Boolean(sbUser.email_confirmed_at || priv?.email_verified),
    role:
      sbUser.email === 'mallicktusar2007@gmail.com'
        ? 'platform_admin'
        : ((prof?.role as UserRole) || fallbackRole),
    orgId: prof?.org_id ? String(prof.org_id) : undefined,
    branchId: prof?.branch_id ? String(prof.branch_id) : undefined,
    assignedCounterId: prof?.assigned_counter_id ? String(prof.assigned_counter_id) : undefined,
    assignedServiceId: prof?.assigned_service_id ? String(prof.assigned_service_id) : undefined,
    authMode: 'supabase',
    createdAt: prof?.created_at ? String(prof.created_at) : now,
    updatedAt: prof?.updated_at ? String(prof.updated_at) : now,
  };
}

export async function updateSupabaseUserProfile(
  supabase: SupabaseClient,
  uid: string,
  updates: { displayName: string; phone?: string }
): Promise<void> {
  const cleanName = clampText(updates.displayName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX);
  const { error: profErr } = await supabase
    .from('profiles')
    .update({ display_name: cleanName, updated_at: new Date().toISOString() })
    .eq('id', uid);
  if (profErr) throw new Error(formatSupabaseDbError(profErr, 'Failed updating profile.'));

  if (typeof updates.phone === 'string') {
    const { error: privErr } = await supabase
      .from('user_private_info')
      .update({
        phone: updates.phone.trim().slice(0, 32),
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', uid);
    if (privErr) throw new Error(formatSupabaseDbError(privErr, 'Failed updating contact phone.'));
  }
}

export async function fetchOrganizations(supabase: SupabaseClient): Promise<Organization[]> {
  const { data, error } = await supabase
    .from('organizations')
    .select('*')
    .eq('is_active', true)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw new Error(formatSupabaseDbError(error, 'Failed loading organizations.'));
  return (data || []).map((r) => mapOrg(r as Record<string, unknown>));
}

export async function fetchDirectorySubcollections(
  supabase: SupabaseClient
): Promise<{ branches: Branch[]; services: ServiceItem[]; queues: QueueState[] }> {
  const [bRes, sRes, qRes] = await Promise.all([
    supabase.from('branches').select('*').eq('is_active', true).limit(100),
    supabase.from('services').select('*').eq('is_active', true).limit(150),
    supabase.from('queues').select('*').limit(150),
  ]);
  if (bRes.error) throw new Error(formatSupabaseDbError(bRes.error, 'Failed loading branches.'));
  if (sRes.error) throw new Error(formatSupabaseDbError(sRes.error, 'Failed loading services.'));
  if (qRes.error) throw new Error(formatSupabaseDbError(qRes.error, 'Failed loading queues.'));

  return {
    branches: (bRes.data || []).map((r) => mapBranch(r as Record<string, unknown>)),
    services: (sRes.data || []).map((r) => mapService(r as Record<string, unknown>)),
    queues: (qRes.data || []).map((r) => mapQueue(r as Record<string, unknown>)),
  };
}

export async function fetchCustomerTokens(
  supabase: SupabaseClient,
  customerUid: string
): Promise<QueueToken[]> {
  const { data, error } = await supabase
    .from('queue_tokens')
    .select('*')
    .eq('customer_uid', customerUid)
    .order('created_at', { ascending: false })
    .limit(60);
  if (error) throw new Error(formatSupabaseDbError(error, 'Failed loading your tokens.'));
  return (data || []).map((r) => mapToken(r as Record<string, unknown>));
}

export async function fetchOrgTokens(
  supabase: SupabaseClient,
  orgId: string
): Promise<QueueToken[]> {
  const { data, error } = await supabase
    .from('queue_tokens')
    .select('*')
    .eq('org_id', orgId)
    .order('ticket_number', { ascending: true })
    .limit(150);
  if (error) throw new Error(formatSupabaseDbError(error, 'Failed loading organization tokens.'));
  return (data || []).map((r) => mapToken(r as Record<string, unknown>));
}

export async function fetchOrgOperations(
  supabase: SupabaseClient,
  orgId: string
): Promise<{
  counters: Counter[];
  staff: StaffMember[];
  events: ServiceEvent[];
  predictions: PredictionRecord[];
}> {
  const [cRes, stRes, evRes, prRes] = await Promise.all([
    supabase.from('counters').select('*').eq('org_id', orgId).limit(50),
    supabase.from('staff_members').select('*').eq('org_id', orgId).limit(60),
    supabase
      .from('service_events')
      .select('*')
      .eq('org_id', orgId)
      .order('created_at', { ascending: false })
      .limit(80),
    supabase
      .from('prediction_records')
      .select('*')
      .eq('org_id', orgId)
      .order('created_at', { ascending: false })
      .limit(60),
  ]);

  if (cRes.error) throw new Error(formatSupabaseDbError(cRes.error, 'Failed loading counters.'));
  if (stRes.error) throw new Error(formatSupabaseDbError(stRes.error, 'Failed loading staff.'));
  if (evRes.error) throw new Error(formatSupabaseDbError(evRes.error, 'Failed loading events.'));
  if (prRes.error) throw new Error(formatSupabaseDbError(prRes.error, 'Failed loading predictions.'));

  return {
    counters: (cRes.data || []).map((r) => mapCounter(r as Record<string, unknown>)),
    staff: (stRes.data || []).map((r) => mapStaff(r as Record<string, unknown>)),
    events: (evRes.data || []).map((r) => mapEvent(r as Record<string, unknown>)),
    predictions: (prRes.data || []).map((r) => mapPrediction(r as Record<string, unknown>)),
  };
}

export async function fetchUserNotifications(
  supabase: SupabaseClient,
  userId: string
): Promise<AppNotification[]> {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(40);
  if (error) throw new Error(formatSupabaseDbError(error, 'Failed loading notifications.'));
  return (data || []).map((r) => mapNotification(r as Record<string, unknown>));
}

export function subscribeSupabaseRealtime(
  supabase: SupabaseClient,
  params: {
    userId: string;
    orgId: string;
    onSync: () => void;
  }
): () => void {
  const channel = supabase
    .channel(`queueless_live_${params.userId}_${params.orgId || 'global'}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'organizations' }, () => params.onSync())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'services' }, () => params.onSync())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'queues' }, () => params.onSync())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'queue_tokens' }, () => params.onSync())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'counters' }, () => params.onSync())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'staff_members' }, () => params.onSync())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'service_events' }, () => params.onSync())
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${params.userId}`,
      },
      () => params.onSync()
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

export async function joinQueueSupabaseTx(
  supabase: SupabaseClient,
  orgId: string,
  serviceId: string
): Promise<QueueToken> {
  const { data, error } = await supabase.rpc('join_queue_tx', {
    p_org_id: orgId,
    p_service_id: serviceId,
  });
  if (error) throw new Error(formatSupabaseDbError(error, 'Failed to join queue.'));
  return mapToken(data as Record<string, unknown>);
}

export async function callNextTokenSupabaseTx(
  supabase: SupabaseClient,
  orgId: string,
  queueId: string,
  counterId?: string
): Promise<QueueToken> {
  const { data, error } = await supabase.rpc('call_next_token_tx', {
    p_org_id: orgId,
    p_queue_id: queueId,
    p_counter_id: counterId || null,
  });
  if (error) throw new Error(formatSupabaseDbError(error, 'Failed to call next token.'));
  return mapToken(data as Record<string, unknown>);
}

export async function updateTokenStatusSupabaseTx(
  supabase: SupabaseClient,
  params: {
    tokenId: string;
    status: TokenStatus;
    skipReason?: string;
    targetQueueId?: string;
  }
): Promise<QueueToken> {
  const { data, error } = await supabase.rpc('update_token_status_tx', {
    p_token_id: params.tokenId,
    p_new_status: params.status,
    p_skip_reason: params.skipReason || null,
    p_target_queue_id: params.targetQueueId || null,
  });
  if (error) throw new Error(formatSupabaseDbError(error, 'Failed to update token.'));
  return mapToken(data as Record<string, unknown>);
}

export async function deleteCustomerHistoryTokenSupabase(
  supabase: SupabaseClient,
  tokenId: string
): Promise<void> {
  const { error } = await supabase.from('queue_tokens').delete().eq('id', tokenId);
  if (error) throw new Error(formatSupabaseDbError(error, 'Unable to delete token record.'));
}

export async function markNotificationsReadSupabase(
  supabase: SupabaseClient,
  userId: string
): Promise<void> {
  const { error } = await supabase
    .from('notifications')
    .update({ read: true })
    .eq('user_id', userId)
    .eq('read', false);
  if (error) throw new Error(formatSupabaseDbError(error, 'Failed marking notifications read.'));
}

export async function deleteNotificationSupabase(
  supabase: SupabaseClient,
  notificationId: string
): Promise<void> {
  const { error } = await supabase.from('notifications').delete().eq('id', notificationId);
  if (error) throw new Error(formatSupabaseDbError(error, 'Failed deleting notification.'));
}

export async function createOrganizationSupabaseTx(
  supabase: SupabaseClient,
  params: {
    name: string;
    category: Organization['category'];
    city: string;
    address: string;
  }
): Promise<string> {
  const { data, error } = await supabase.rpc('create_organization_tx', {
    p_name: clampText(params.name, BLUEPRINT_LIMITS.ORG_NAME_MAX),
    p_category: params.category,
    p_city: clampText(params.city, BLUEPRINT_LIMITS.CITY_MAX),
    p_address: clampText(params.address, BLUEPRINT_LIMITS.ADDRESS_MAX),
  });
  if (error) throw new Error(formatSupabaseDbError(error, 'Failed creating organization.'));
  return String(data);
}

export async function updateOrganizationSupabase(
  supabase: SupabaseClient,
  orgId: string,
  updates: {
    name: string;
    category: Organization['category'];
    city: string;
    address: string;
  }
): Promise<void> {
  const { error } = await supabase
    .from('organizations')
    .update({
      name: clampText(updates.name, BLUEPRINT_LIMITS.ORG_NAME_MAX),
      category: updates.category,
      city: clampText(updates.city, BLUEPRINT_LIMITS.CITY_MAX),
      address: clampText(updates.address, BLUEPRINT_LIMITS.ADDRESS_MAX),
      updated_at: new Date().toISOString(),
    })
    .eq('id', orgId);
  if (error) throw new Error(formatSupabaseDbError(error, 'Failed updating organization.'));
}

export async function deleteOrganizationSupabase(
  supabase: SupabaseClient,
  orgId: string
): Promise<void> {
  const { error } = await supabase.from('organizations').delete().eq('id', orgId);
  if (error) throw new Error(formatSupabaseDbError(error, 'Failed deleting organization.'));
}

export async function createServiceSupabaseTx(
  supabase: SupabaseClient,
  params: {
    orgId: string;
    name: string;
    category: string;
    prefix: string;
    avgDurationMin: number;
    activeCounters: number;
  }
): Promise<string> {
  const { data, error } = await supabase.rpc('create_service_tx', {
    p_org_id: params.orgId,
    p_name: clampText(params.name, BLUEPRINT_LIMITS.SERVICE_NAME_MAX),
    p_category: clampText(params.category, 80),
    p_prefix: clampText(params.prefix.toUpperCase(), BLUEPRINT_LIMITS.PREFIX_MAX),
    p_avg_duration_min: Math.max(1, Math.min(240, Math.round(params.avgDurationMin))),
    p_active_counters: Math.max(1, Math.min(50, Math.round(params.activeCounters))),
  });
  if (error) throw new Error(formatSupabaseDbError(error, 'Failed creating service.'));
  return String(data);
}

export async function deleteServiceSupabase(
  supabase: SupabaseClient,
  serviceId: string
): Promise<void> {
  const { error } = await supabase.from('services').delete().eq('id', serviceId);
  if (error) throw new Error(formatSupabaseDbError(error, 'Failed deleting service.'));
}

export async function createCounterSupabase(
  supabase: SupabaseClient,
  params: {
    orgId: string;
    branchId: string;
    serviceId: string;
    name: string;
  }
): Promise<void> {
  const id = `cnt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const { error } = await supabase.from('counters').insert({
    id,
    org_id: params.orgId,
    branch_id: params.branchId,
    service_id: params.serviceId,
    name: clampText(params.name, 60),
    status: 'Online',
  });
  if (error) throw new Error(formatSupabaseDbError(error, 'Failed creating counter.'));
}

export async function updateCounterStatusSupabase(
  supabase: SupabaseClient,
  counterId: string,
  status: CounterStatus
): Promise<void> {
  const { error } = await supabase
    .from('counters')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', counterId);
  if (error) throw new Error(formatSupabaseDbError(error, 'Failed updating counter status.'));
}

export async function deleteCounterSupabase(
  supabase: SupabaseClient,
  counterId: string
): Promise<void> {
  const { error } = await supabase.from('counters').delete().eq('id', counterId);
  if (error) throw new Error(formatSupabaseDbError(error, 'Failed deleting counter.'));
}

export async function assignStaffByEmailSupabaseTx(
  supabase: SupabaseClient,
  params: {
    orgId: string;
    email: string;
    counterId?: string;
    serviceId?: string;
  }
): Promise<string> {
  const { data, error } = await supabase.rpc('assign_staff_by_email_tx', {
    p_org_id: params.orgId,
    p_email: params.email.trim().toLowerCase(),
    p_counter_id: params.counterId || null,
    p_service_id: params.serviceId || null,
  });
  if (error) throw new Error(formatSupabaseDbError(error, 'Failed assigning staff member.'));
  return String(data);
}

export async function removeStaffMemberSupabase(
  supabase: SupabaseClient,
  orgId: string,
  uid: string
): Promise<void> {
  const { error } = await supabase
    .from('staff_members')
    .delete()
    .eq('org_id', orgId)
    .eq('uid', uid);
  if (error) throw new Error(formatSupabaseDbError(error, 'Failed removing staff member.'));
}
