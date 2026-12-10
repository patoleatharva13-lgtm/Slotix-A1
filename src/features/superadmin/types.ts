export interface SaAlert {
  id: string;
  tone: 'critical' | 'warn' | 'info';
  title: string;
  detail: string;
}

export interface SaOverview {
  summary: {
    totalLocations: number;
    activeLocations: number;
    inactiveLocations: number;
    totalSlots: number;
    occupiedSlots: number;
    availableSlots: number;
    reservedSlots: number;
    activeSessions: number;
    activeOwners: number;
    managers: number;
    pendingInvites: number;
    verifiedRevenueCents: number;
    openReports: number;
  };
  cameras: { total: number; online: number; offline: number; scanning: number };
  alerts: SaAlert[];
}

export interface SaLocation {
  id: number;
  code: string;
  name: string;
  address: string;
  city: string;
  latitude: number;
  longitude: number;
  hourlyRateCents: number;
  status: string;
  totalSlots: number;
  occupiedSlots: number;
  availableSlots: number;
  ownerNames: string[];
  cameraCount: number;
  camerasOnline: number;
}

export interface SaUser {
  id: number;
  email: string;
  fullName: string;
  phone: string | null;
  role: string;
  status: string;
  createdAt: string;
  locationId: number | null;
  locationName: string | null;
}

export interface SaInvite {
  id: number;
  email: string;
  fullName: string;
  role: string;
  createdAt: string;
  locationId: number | null;
  locationName: string | null;
}

export interface SaLocationOption {
  id: number;
  name: string;
}

export interface SaAuditLog {
  id: number;
  actorEmail: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  createdAt: string;
}

export interface SaAnprLog {
  id: number;
  locationId: number | null;
  plateText: string;
  eventType: string;
  confidence: number;
  eventTimestamp: string;
  locationName: string;
  cameraName: string;
  reviewStatus: string;
}

export interface SaSetting {
  id: number;
  key: string;
  value: string;
  category: string;
  description: string;
}

export interface SaReport {
  id: number;
  reportRef: string;
  userId: number;
  locationId: number | null;
  bookingId: number | null;
  category: string;
  priority: string;
  subject: string;
  description: string;
  status: string;
  resolutionNotes: string | null;
  createdAt: string;
  customerName: string;
  customerEmail: string;
  locationName: string;
}

export interface SaFinance {
  summary: {
    verifiedCents: number;
    refundedCents: number;
    pendingCents: number;
    transactions: number;
  };
  perLocation: { locationId: number; name: string; revenueCents: number; transactions: number }[];
  transactions: {
    id: number;
    bookingRef: string;
    locationName: string;
    amountCents: number;
    status: string;
    createdAt: string;
  }[];
}
