export type UserRole = 'customer' | 'org_admin' | 'staff' | 'platform_admin';

export type OrganizationCategory =
  | 'Healthcare'
  | 'Banking'
  | 'Education'
  | 'Government'
  | 'Hospitality'
  | 'Diagnostics';

export type TokenStatus =
  | 'Waiting'
  | 'Called'
  | 'Serving'
  | 'Completed'
  | 'Cancelled'
  | 'Skipped';

export type CounterStatus = 'Online' | 'Busy' | 'Paused' | 'Offline';

export type NotificationType =
  | 'joined'
  | 'called'
  | 'approaching'
  | 'delay'
  | 'completed'
  | 'cancelled';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  emailVerified: boolean;
  role: UserRole;
  orgId?: string;
  branchId?: string;
  assignedCounterId?: string;
  assignedServiceId?: string;
  authMode: 'supabase';
  createdAt: string;
  updatedAt: string;
}

export interface PublicLandingSnapshot {
  orgCount: number;
  queueCount: number;
  waitingCount: number;
  completedCount: number;
  eventsCount: number;
  onlineCounters: number;
  totalCounters: number;
  avgWaitMin: number;
  organizations: Array<{
    id: string;
    name: string;
    category: OrganizationCategory;
    city: string;
    activeCounters: number;
  }>;
  queues: Array<{
    id: string;
    orgId: string;
    serviceName: string;
    waitingCount: number;
    activeCounters: number;
    avgDurationMin: number;
    currentServingNumber: number;
  }>;
  hourlyEvents: Array<{
    hour: string;
    arrivals: number;
    wait: number;
  }>;
}

export interface Organization {
  id: string;
  name: string;
  category: OrganizationCategory;
  city: string;
  address: string;
  ownerId: string;
  activeCounters: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Branch {
  id: string;
  orgId: string;
  name: string;
  city: string;
  address: string;
  isActive: boolean;
  createdAt: string;
}

export interface ServiceItem {
  id: string;
  orgId: string;
  branchId: string;
  name: string;
  category: string;
  prefix: string;
  avgDurationMin: number;
  activeCounters: number;
  isActive: boolean;
  createdAt: string;
}

export interface Counter {
  id: string;
  orgId: string;
  branchId: string;
  name: string;
  serviceId: string;
  staffUid?: string;
  staffName?: string;
  status: CounterStatus;
  currentTokenId?: string;
  updatedAt: string;
}

export interface StaffMember {
  uid: string;
  orgId: string;
  branchId: string;
  displayName: string;
  counterId: string;
  serviceId: string;
  active: boolean;
  servedCount: number;
  avgServiceMin: number;
  updatedAt: string;
}

export interface QueueState {
  id: string;
  orgId: string;
  branchId: string;
  serviceId: string;
  serviceName: string;
  currentServingNumber: number;
  nextTicketNumber: number;
  waitingCount: number;
  activeCounters: number;
  avgDurationMin: number;
  updatedAt: string;
}

export interface QueueToken {
  id: string;
  tokenCode: string;
  orgId: string;
  orgName: string;
  branchId: string;
  branchName: string;
  serviceId: string;
  serviceName: string;
  customerUid: string;
  customerName: string;
  queueId: string;
  ticketNumber: number;
  position: number;
  status: TokenStatus;
  estimatedWaitMin: number;
  counterId?: string;
  counterName?: string;
  staffUid?: string;
  skipReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceEvent {
  id: string;
  orgId: string;
  branchId: string;
  serviceId: string;
  tokenId: string;
  tokenCode: string;
  staffUid: string;
  staffName: string;
  eventType: 'Called' | 'Serving' | 'Completed' | 'Skipped' | 'Cancelled' | 'Transferred';
  waitDurationMin: number;
  serviceDurationMin: number;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  tokenId?: string;
  read: boolean;
  createdAt: string;
}

export interface PredictionRecord {
  id: string;
  orgId: string;
  serviceId: string;
  queueId: string;
  customersAhead: number;
  activeCounters: number;
  predictedWaitMin: number;
  actualWaitMin?: number;
  modelVersion: string;
  anomalyFlag: boolean;
  createdAt: string;
}

export interface PredictionOutput {
  predictedWaitMin: number;
  baselineWaitMin: number;
  calibrationFactor: number;
  hourMultiplier: number;
  anomalyFlag: boolean;
  anomalyReason: string | null;
  zScore: number;
  modelName: string;
  observationsUsed: number;
  confidenceLabel: string;
  maeMinutes: number | null;
}

// Validation constants synchronized with Supabase PostgreSQL schema constraints
export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  ID_MAX: 128,
  DISPLAY_NAME_MAX: 100,
  ORG_NAME_MAX: 120,
  CITY_MAX: 80,
  ADDRESS_MAX: 200,
  SERVICE_NAME_MAX: 120,
  PREFIX_MAX: 6,
  TOKEN_CODE_MAX: 24,
  SKIP_REASON_MAX: 200,
  NOTIFICATION_TITLE_MAX: 120,
  NOTIFICATION_MSG_MAX: 400,
} as const;

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, BLUEPRINT_LIMITS.ID_MAX);
  return cleaned.length > 0 ? cleaned : 'id_' + Date.now();
}

export function clampText(raw: string, maxLen: number): string {
  return raw.trim().slice(0, maxLen);
}
