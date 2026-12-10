import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.ts';
import {
  auditLogs,
  bookings,
  cameras,
  cctvEvents,
  managerLocationAssignments,
  operatingHours,
  parkingLocations,
  parkingSessions,
  parkingSlots,
  parkingZones,
  payments,
  profiles,
  supportReports,
  systemSettings,
} from '../../db/schema.ts';
import { type AuthRequest, requireAuth, requireRole } from '../../middleware/auth.ts';
import { writeAuditLog } from '../audit.ts';
import { mapDatabaseError } from '../dbErrors.ts';
import { getOwnerAdminEmails } from '../ownerAdmins.ts';

/**
 * Platform owner (Super Admin) console API.
 *
 * Every route requires the effective super_admin role. An admin account may
 * preview that role through the existing workspace switch header, so the owner
 * console is reachable without a second sign-in when the owner is also an admin.
 */
export const superAdminRouter = Router();
superAdminRouter.use(requireAuth, requireRole('super_admin'));

const createLocationSchema = z.object({
  name: z.string().trim().min(3).max(120),
  code: z.string().trim().min(3).max(24).optional(),
  address: z.string().trim().min(5).max(200),
  city: z.string().trim().min(2).max(80).default('Mumbai'),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  totalSlots: z.number().int().min(2).max(400).default(20),
  hourlyRateCents: z.number().int().min(100).max(100000),
});

const updateLocationSchema = z.object({
  name: z.string().trim().min(3).max(120).optional(),
  address: z.string().trim().min(5).max(200).optional(),
  city: z.string().trim().min(2).max(80).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  hourlyRateCents: z.number().int().min(100).max(100000).optional(),
  status: z.enum(['active', 'maintenance', 'inactive']).optional(),
});

const updateUserSchema = z.object({
  role: z.enum(['normal_user', 'parking_manager', 'admin']).optional(),
  status: z.enum(['active', 'suspended']).optional(),
  locationId: z.number().int().positive().nullable().optional(),
});

const inviteSchema = z.object({
  email: z.string().trim().email(),
  fullName: z.string().trim().min(2).max(120),
  role: z.enum(['admin', 'parking_manager']),
  locationId: z.number().int().positive().nullable().optional(),
});

const reportUpdateSchema = z.object({
  status: z.enum(['open', 'in_review', 'resolved', 'closed']),
  resolutionNotes: z.string().trim().max(1500).default(''),
});

const settingUpdateSchema = z.object({
  value: z.string().trim().min(1).max(200),
});

function rupeeRate(cents: number): number {
  return Number((cents / 100).toFixed(2));
}

async function activeAssignmentMap() {
  const rows = await db
    .select({
      profileId: managerLocationAssignments.managerProfileId,
      locationId: managerLocationAssignments.locationId,
    })
    .from(managerLocationAssignments)
    .where(eq(managerLocationAssignments.active, true));
  const map = new Map<number, number>();
  for (const row of rows) {
    if (!map.has(row.profileId)) map.set(row.profileId, row.locationId);
  }
  return map;
}

// 1. Platform overview: KPIs, platform totals and abnormal activity feed.
superAdminRouter.get('/overview', async (_req, res) => {
  try {
    const [allProfiles, allLocations, allSlots, allCameras, allPayments, allReports, activeSessions] =
      await Promise.all([
        db.select().from(profiles),
        db.select().from(parkingLocations),
        db.select().from(parkingSlots),
        db.select().from(cameras),
        db.select({ status: payments.status, amountCents: payments.amountCents }).from(payments),
        db.select().from(supportReports),
        db.select({ id: parkingSessions.id }).from(parkingSessions).where(eq(parkingSessions.status, 'active')),
      ]);

    const verifiedRevenueCents = allPayments
      .filter((p) => p.status === 'verified')
      .reduce((sum, p) => sum + p.amountCents, 0);

    const activeLocations = allLocations.filter((l) => l.status === 'active');
    const pendingInvites = allProfiles.filter((p) => p.status === 'invited');
    const onlineCameras = allCameras.filter((c) => c.enabled && c.status === 'online');
    const offlineCameras = allCameras.filter(
      (c) => c.enabled && c.status !== 'online'
    );
    const openReports = allReports.filter((r) => r.status === 'open' || r.status === 'in_review');

    const alerts: Array<{
      id: string;
      tone: 'critical' | 'warn' | 'info';
      title: string;
      detail: string;
    }> = [];

    for (const cam of offlineCameras.slice(0, 8)) {
      const loc = allLocations.find((l) => l.id === cam.locationId);
      alerts.push({
        id: `cam-${cam.id}`,
        tone: 'critical',
        title: `${cam.name} is offline`,
        detail: `${loc?.name ?? 'Unknown location'} · camera health check failed`,
      });
    }
    for (const report of openReports.slice(0, 8)) {
      alerts.push({
        id: `report-${report.id}`,
        tone: report.priority === 'high' ? 'critical' : 'warn',
        title: `Open ${report.category.replace(/_/g, ' ')} report`,
        detail: `${report.reportRef} · ${report.subject}`,
      });
    }
    for (const loc of allLocations.filter((l) => l.status === 'maintenance').slice(0, 5)) {
      alerts.push({
        id: `loc-${loc.id}`,
        tone: 'warn',
        title: `${loc.name} is under maintenance`,
        detail: `${loc.city} · new bookings blocked`,
      });
    }

    res.json({
      summary: {
        totalLocations: allLocations.length,
        activeLocations: activeLocations.length,
        inactiveLocations: allLocations.length - activeLocations.length,
        totalSlots: allSlots.length,
        occupiedSlots: allSlots.filter((s) => s.operationalStatus === 'occupied').length,
        availableSlots: allSlots.filter((s) => s.operationalStatus === 'available').length,
        reservedSlots: allSlots.filter((s) => s.operationalStatus === 'reserved').length,
        activeSessions: activeSessions.length,
        activeOwners: allProfiles.filter((p) => p.role === 'admin').length,
        managers: allProfiles.filter((p) => p.role === 'parking_manager').length,
        pendingInvites: pendingInvites.length,
        verifiedRevenueCents,
        openReports: openReports.length,
      },
      cameras: {
        total: allCameras.length,
        online: onlineCameras.length,
        offline: offlineCameras.length,
        scanning: allCameras.filter((c) => c.enabled).length,
      },
      alerts,
    });
  } catch (error) {
    const mapped = mapDatabaseError(error, 'Unable to load the platform overview.');
    console.error('GET /api/super-admin/overview failed:', mapped.pgCode || error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// 2. Infrastructure: every managed location with slot and owner context.
superAdminRouter.get('/locations', async (_req, res) => {
  try {
    const [locs, slots, cams, assignments, owners] = await Promise.all([
      db.select().from(parkingLocations).orderBy(parkingLocations.id),
      db.select().from(parkingSlots),
      db.select({ id: cameras.id, locationId: cameras.locationId, enabled: cameras.enabled, status: cameras.status }).from(cameras),
      db
        .select({
          locationId: managerLocationAssignments.locationId,
          managerProfileId: managerLocationAssignments.managerProfileId,
        })
        .from(managerLocationAssignments)
        .where(eq(managerLocationAssignments.active, true)),
      db.select({ id: profiles.id, fullName: profiles.fullName, role: profiles.role }).from(profiles),
    ]);

    const ownerName = new Map(owners.map((o) => [o.id, o.fullName]));

    res.json({
      locations: locs.map((loc) => {
        const locSlots = slots.filter((s) => s.locationId === loc.id);
        const locCams = cams.filter((c) => c.locationId === loc.id);
        const locOwners = assignments
          .filter((a) => a.locationId === loc.id)
          .map((a) => ownerName.get(a.managerProfileId) || 'Unassigned');
        return {
          id: loc.id,
          code: loc.code,
          name: loc.name,
          address: loc.address,
          city: loc.city,
          latitude: loc.latitude,
          longitude: loc.longitude,
          hourlyRateCents: loc.hourlyRateCents,
          status: loc.status,
          totalSlots: locSlots.length,
          occupiedSlots: locSlots.filter((s) => s.operationalStatus === 'occupied').length,
          availableSlots: locSlots.filter((s) => s.operationalStatus === 'available').length,
          ownerNames: locOwners,
          cameraCount: locCams.length,
          camerasOnline: locCams.filter((c) => c.enabled && c.status === 'online').length,
        };
      }),
    });
  } catch (error) {
    const mapped = mapDatabaseError(error, 'Unable to load platform infrastructure.');
    console.error('GET /api/super-admin/locations failed:', mapped.pgCode || error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

superAdminRouter.post('/locations', async (req: AuthRequest, res) => {
  const parsed = createLocationSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid location details.', details: parsed.error.flatten() });
  }
  const data = parsed.data;
  if (Math.abs(data.latitude) < 0.0001 && Math.abs(data.longitude) < 0.0001) {
    return res.status(400).json({ error: 'Valid latitude and longitude are required.' });
  }

  const baseCode =
    data.code ||
    data.name
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 16);
  const code = baseCode.length >= 3 ? baseCode : `LOC-${Date.now().toString().slice(-6)}`;

  try {
    const created = await db.transaction(async (tx) => {
      const locRows = await tx
        .insert(parkingLocations)
        .values({
          code,
          name: data.name,
          address: data.address,
          city: data.city,
          latitude: data.latitude,
          longitude: data.longitude,
          hourlyRateCents: data.hourlyRateCents,
          status: 'active',
          supportedVehicleTypes: JSON.stringify(['car', 'suv', 'motorcycle']),
          description: '',
          isDemoData: false,
        })
        .returning();
      const loc = locRows[0];

      const zoneRows = await tx
        .insert(parkingZones)
        .values({ locationId: loc.id, name: 'Level 1 Main Deck', floor: 'Level 1' })
        .returning();
      const zone = zoneRows[0];

      await tx.insert(parkingSlots).values(
        Array.from({ length: data.totalSlots }, (_, idx) => ({
          locationId: loc.id,
          zoneId: zone.id,
          slotCode: `A-${String(idx + 1).padStart(2, '0')}`,
          vehicleType: ['car', 'suv', 'motorcycle'][idx % 3],
          operationalStatus: 'available',
        }))
      );

      // Default facility policy rows created with every new location.
      await tx.insert(operatingHours).values(
        Array.from({ length: 7 }, (_, day) => ({
          locationId: loc.id,
          dayOfWeek: day,
          openTime: '00:00',
          closeTime: '23:59',
          isClosed: false,
        }))
      );

      return loc;
    });

    await writeAuditLog({
      actorProfileId: req.profile!.id,
      actorEmail: req.profile!.email,
      actorRole: 'super_admin',
      action: 'platform_location_onboarded',
      entityType: 'parking_location',
      entityId: created.id,
      metadata: { code: created.code, name: created.name },
    });

    res.status(201).json({ location: created });
  } catch (error) {
    const mapped = mapDatabaseError(error, 'Unable to onboard the location.', {
      uniqueConflictMessage: 'A location with that code already exists.',
    });
    if (mapped.status !== 409) {
      console.error('POST /api/super-admin/locations failed:', mapped.pgCode || error);
    }
    res.status(mapped.status).json({ error: mapped.message });
  }
});

superAdminRouter.patch('/locations/:id', async (req: AuthRequest, res) => {
  const locationId = Number(req.params.id);
  if (!Number.isInteger(locationId) || locationId <= 0) {
    return res.status(400).json({ error: 'Invalid location ID.' });
  }
  const parsed = updateLocationSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid location update.' });
  }
  try {
    const updated = await db
      .update(parkingLocations)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(parkingLocations.id, locationId))
      .returning();
    if (updated.length === 0) return res.status(404).json({ error: 'Location not found.' });

    await writeAuditLog({
      actorProfileId: req.profile!.id,
      actorEmail: req.profile!.email,
      actorRole: 'super_admin',
      action: 'platform_location_updated',
      entityType: 'parking_location',
      entityId: locationId,
      metadata: parsed.data,
    });
    res.json({ location: updated[0] });
  } catch (error) {
    const mapped = mapDatabaseError(error, 'Unable to update the location.');
    res.status(mapped.status).json({ error: mapped.message });
  }
});

superAdminRouter.delete('/locations/:id', async (req: AuthRequest, res) => {
  const locationId = Number(req.params.id);
  if (!Number.isInteger(locationId) || locationId <= 0) {
    return res.status(400).json({ error: 'Invalid location ID.' });
  }
  try {
    const linked = await db
      .select({ id: bookings.id })
      .from(bookings)
      .where(eq(bookings.locationId, locationId))
      .limit(1);
    if (linked.length > 0) {
      return res.status(409).json({
        error: 'This location has booking history. Deactivate it instead of removing it.',
      });
    }
    const deleted = await db
      .delete(parkingLocations)
      .where(eq(parkingLocations.id, locationId))
      .returning();
    if (deleted.length === 0) return res.status(404).json({ error: 'Location not found.' });

    await writeAuditLog({
      actorProfileId: req.profile!.id,
      actorEmail: req.profile!.email,
      actorRole: 'super_admin',
      action: 'platform_location_removed',
      entityType: 'parking_location',
      entityId: locationId,
      metadata: { code: deleted[0].code, name: deleted[0].name },
    });
    res.json({ deletedId: locationId });
  } catch (error) {
    const mapped = mapDatabaseError(error, 'Unable to remove the location.');
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// 3. Users, owners and staff (plus pending email invites).
superAdminRouter.get('/users', async (_req, res) => {
  try {
    const [rows, assignments, locs] = await Promise.all([
      db.select().from(profiles).orderBy(desc(profiles.createdAt)),
      db
        .select({
          managerProfileId: managerLocationAssignments.managerProfileId,
          locationId: managerLocationAssignments.locationId,
        })
        .from(managerLocationAssignments)
        .where(eq(managerLocationAssignments.active, true)),
      db.select({ id: parkingLocations.id, name: parkingLocations.name }).from(parkingLocations),
    ]);
    const locName = new Map(locs.map((l) => [l.id, l.name]));
    const assignmentByProfile = new Map<number, number>();
    for (const a of assignments) {
      if (!assignmentByProfile.has(a.managerProfileId)) {
        assignmentByProfile.set(a.managerProfileId, a.locationId);
      }
    }

    res.json({
      users: rows
        .filter((u) => u.status !== 'invited')
        .map((u) => {
          const locId = assignmentByProfile.get(u.id) ?? null;
          return {
            id: u.id,
            email: u.email,
            fullName: u.fullName,
            phone: u.phone,
            role: u.role,
            status: u.status,
            createdAt: u.createdAt,
            locationId: locId,
            locationName: locId ? locName.get(locId) || null : null,
          };
        }),
      invites: rows
        .filter((u) => u.status === 'invited')
        .map((u) => {
          const locId = assignmentByProfile.get(u.id) ?? null;
          return {
            id: u.id,
            email: u.email,
            fullName: u.fullName,
            role: u.role,
            createdAt: u.createdAt,
            locationId: locId,
            locationName: locId ? locName.get(locId) || null : null,
          };
        }),
      locations: locs,
    });
  } catch (error) {
    const mapped = mapDatabaseError(error, 'Unable to load platform users.');
    res.status(mapped.status).json({ error: mapped.message });
  }
});

superAdminRouter.patch('/users/:id', async (req: AuthRequest, res) => {
  const userId = Number(req.params.id);
  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(400).json({ error: 'Invalid user ID.' });
  }
  const parsed = updateUserSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid user update.' });
  }
  if (userId === req.profile!.id && parsed.data.status === 'suspended') {
    return res.status(400).json({ error: 'You cannot suspend your own account.' });
  }
  try {
    const targetRows = await db
      .select({ id: profiles.id, email: profiles.email, role: profiles.role })
      .from(profiles)
      .where(eq(profiles.id, userId))
      .limit(1);
    if (targetRows.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }
    const target = targetRows[0];
    const ownerEmails = getOwnerAdminEmails();
    const isProtectedOwner =
      target.role === 'super_admin' || ownerEmails.has(target.email.trim().toLowerCase());
    if (isProtectedOwner) {
      const attemptsProtectedChange =
        parsed.data.role !== undefined ||
        parsed.data.status !== undefined ||
        parsed.data.locationId !== undefined;
      if (attemptsProtectedChange) {
        return res.status(403).json({
          error: 'Platform owner accounts are protected from role, status and facility changes.',
        });
      }
    }

    const updated = await db.transaction(async (tx) => {
      const result = await tx
        .update(profiles)
        .set({
          ...(parsed.data.role ? { role: parsed.data.role } : {}),
          ...(parsed.data.status ? { status: parsed.data.status } : {}),
          updatedAt: new Date(),
        })
        .where(eq(profiles.id, userId))
        .returning();
      if (result.length === 0) return null;

      if (parsed.data.locationId !== undefined) {
        await tx
          .update(managerLocationAssignments)
          .set({ active: false })
          .where(eq(managerLocationAssignments.managerProfileId, userId));
        const finalRole = parsed.data.role ?? target.role;
        if (parsed.data.locationId && finalRole === 'parking_manager') {
          await tx
            .insert(managerLocationAssignments)
            .values({ managerProfileId: userId, locationId: parsed.data.locationId, active: true })
            .onConflictDoUpdate({
              target: [managerLocationAssignments.managerProfileId, managerLocationAssignments.locationId],
              set: { active: true },
            });
        }
      }
      return result[0];
    });

    if (!updated) return res.status(404).json({ error: 'User not found or account is not active.' });

    await writeAuditLog({
      actorProfileId: req.profile!.id,
      actorEmail: req.profile!.email,
      actorRole: 'super_admin',
      action: 'platform_user_updated',
      entityType: 'profile',
      entityId: userId,
      metadata: parsed.data,
    });
    res.json({ user: updated });
  } catch (error) {
    const mapped = mapDatabaseError(error, 'Unable to update the user account.');
    res.status(mapped.status).json({ error: mapped.message });
  }
});

superAdminRouter.post('/invites', async (req: AuthRequest, res) => {
  const parsed = inviteSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Enter a valid email, name and role for the invite.' });
  }
  const email = parsed.data.email.toLowerCase();
  try {
    const existing = await db
      .select({ id: profiles.id, status: profiles.status })
      .from(profiles)
      .where(eq(profiles.email, email))
      .limit(1);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'An account or invite already uses this email address.' });
    }

    const inserted = await db
      .insert(profiles)
      .values({
        uid: `invite_${randomUUID()}`,
        email,
        fullName: parsed.data.fullName,
        role: parsed.data.role,
        status: 'invited',
      })
      .returning();
    const invite = inserted[0];

    if (parsed.data.locationId) {
      await db.insert(managerLocationAssignments).values({
        managerProfileId: invite.id,
        locationId: parsed.data.locationId,
        active: true,
      });
    }

    await writeAuditLog({
      actorProfileId: req.profile!.id,
      actorEmail: req.profile!.email,
      actorRole: 'super_admin',
      action: 'platform_staff_invited',
      entityType: 'profile',
      entityId: invite.id,
      metadata: { email, role: invite.role, locationId: parsed.data.locationId ?? null },
    });

    res.status(201).json({ invite });
  } catch (error) {
    const mapped = mapDatabaseError(error, 'Unable to create the invite.', {
      uniqueConflictMessage: 'An account or invite already uses this email address.',
    });
    res.status(mapped.status).json({ error: mapped.message });
  }
});

superAdminRouter.delete('/invites/:id', async (req: AuthRequest, res) => {
  const inviteId = Number(req.params.id);
  if (!Number.isInteger(inviteId) || inviteId <= 0) {
    return res.status(400).json({ error: 'Invalid invite ID.' });
  }
  try {
    const deleted = await db
      .delete(profiles)
      .where(and(eq(profiles.id, inviteId), eq(profiles.status, 'invited')))
      .returning();
    if (deleted.length === 0) return res.status(404).json({ error: 'Invite not found.' });

    await writeAuditLog({
      actorProfileId: req.profile!.id,
      actorEmail: req.profile!.email,
      actorRole: 'super_admin',
      action: 'platform_staff_invite_revoked',
      entityType: 'profile',
      entityId: inviteId,
      metadata: { email: deleted[0].email },
    });
    res.json({ deletedId: inviteId });
  } catch (error) {
    const mapped = mapDatabaseError(error, 'Unable to revoke the invite.');
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// 4. Security: cross-location ANPR logs, audit trail and global policies.
superAdminRouter.get('/anpr-logs', async (_req, res) => {
  try {
    const rows = await db
      .select({
        event: cctvEvents,
        locationName: parkingLocations.name,
        cameraName: cameras.name,
        cameraSourceId: cameras.sourceCameraId,
      })
      .from(cctvEvents)
      .leftJoin(parkingLocations, eq(cctvEvents.locationId, parkingLocations.id))
      .leftJoin(cameras, eq(cctvEvents.sourceCameraId, cameras.sourceCameraId))
      .orderBy(desc(cctvEvents.eventTimestamp))
      .limit(60);

    res.json({
      logs: rows.map((r) => ({
        id: r.event.id,
        locationId: r.event.locationId,
        plateText: r.event.plateText || '',
        eventType: r.event.eventType,
        confidence: r.event.confidence,
        eventTimestamp: r.event.eventTimestamp,
        locationName: r.locationName || 'Unknown location',
        cameraName: r.cameraName || r.cameraSourceId || 'ANPR camera',
        reviewStatus: r.event.reviewStatus,
      })),
    });
  } catch (error) {
    const mapped = mapDatabaseError(error, 'Unable to load ANPR logs.');
    res.status(mapped.status).json({ error: mapped.message });
  }
});

superAdminRouter.get('/audit-logs', async (_req, res) => {
  try {
    const logs = await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(120);
    res.json({ logs });
  } catch (error) {
    const mapped = mapDatabaseError(error, 'Unable to load audit logs.');
    res.status(mapped.status).json({ error: mapped.message });
  }
});

superAdminRouter.get('/settings', async (_req, res) => {
  try {
    const settings = await db
      .select()
      .from(systemSettings)
      .orderBy(systemSettings.category, systemSettings.key);
    res.json({ settings });
  } catch (error) {
    const mapped = mapDatabaseError(error, 'Unable to load platform policies.');
    res.status(mapped.status).json({ error: mapped.message });
  }
});

superAdminRouter.patch('/settings/:key', async (req: AuthRequest, res) => {
  const key = String(req.params.key || '').trim();
  const parsed = settingUpdateSchema.safeParse(req.body);
  if (!key || !parsed.success) {
    return res.status(400).json({ error: 'Invalid policy update.' });
  }
  try {
    const updated = await db
      .update(systemSettings)
      .set({ value: parsed.data.value, updatedByProfileId: req.profile!.id, updatedAt: new Date() })
      .where(eq(systemSettings.key, key))
      .returning();
    if (updated.length === 0) return res.status(404).json({ error: 'Policy not found.' });

    await writeAuditLog({
      actorProfileId: req.profile!.id,
      actorEmail: req.profile!.email,
      actorRole: 'super_admin',
      action: 'platform_policy_updated',
      entityType: 'system_setting',
      entityId: key,
      metadata: { value: parsed.data.value },
    });
    res.json({ setting: updated[0] });
  } catch (error) {
    const mapped = mapDatabaseError(error, 'Unable to update the platform policy.');
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// 5. Customer reports, problems and booking disputes.
superAdminRouter.get('/reports', async (req, res) => {
  const status = String(req.query.status || '').trim();
  try {
    const rows = await db
      .select({
        report: supportReports,
        customerName: profiles.fullName,
        customerEmail: profiles.email,
        locationName: parkingLocations.name,
      })
      .from(supportReports)
      .leftJoin(profiles, eq(supportReports.userProfileId, profiles.id))
      .leftJoin(parkingLocations, eq(supportReports.locationId, parkingLocations.id))
      .orderBy(desc(supportReports.createdAt))
      .limit(150);

    const reports = rows
      .filter((r) => !status || r.report.status === status)
      .map((r) => ({
        ...r.report,
        customerName: r.customerName || 'Unknown driver',
        customerEmail: r.customerEmail || '',
        locationName: r.locationName || 'Unassigned',
      }));

    res.json({ reports });
  } catch (error) {
    const mapped = mapDatabaseError(error, 'Unable to load customer reports.');
    res.status(mapped.status).json({ error: mapped.message });
  }
});

superAdminRouter.patch('/reports/:id', async (req: AuthRequest, res) => {
  const reportId = Number(req.params.id);
  if (!Number.isInteger(reportId) || reportId <= 0) {
    return res.status(400).json({ error: 'Invalid report ID.' });
  }
  const parsed = reportUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid report update.' });
  }
  try {
    const updated = await db
      .update(supportReports)
      .set({
        status: parsed.data.status,
        resolutionNotes: parsed.data.resolutionNotes,
        updatedAt: new Date(),
      })
      .where(eq(supportReports.id, reportId))
      .returning();
    if (updated.length === 0) return res.status(404).json({ error: 'Report not found.' });

    await writeAuditLog({
      actorProfileId: req.profile!.id,
      actorEmail: req.profile!.email,
      actorRole: 'super_admin',
      action: 'platform_report_resolved',
      entityType: 'support_report',
      entityId: reportId,
      metadata: { status: parsed.data.status },
    });
    res.json({ report: updated[0] });
  } catch (error) {
    const mapped = mapDatabaseError(error, 'Unable to update the report.');
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// 6. Platform financials.
superAdminRouter.get('/finance', async (_req, res) => {
  try {
    const [rows, locs] = await Promise.all([
      db
        .select({
          payment: payments,
          bookingRef: bookings.bookingRef,
          locationName: parkingLocations.name,
        })
        .from(payments)
        .innerJoin(bookings, eq(payments.bookingId, bookings.id))
        .innerJoin(parkingLocations, eq(payments.locationId, parkingLocations.id))
        .orderBy(desc(payments.createdAt))
        .limit(200),
      db.select({ id: parkingLocations.id, name: parkingLocations.name }).from(parkingLocations),
    ]);

    let verifiedCents = 0;
    let refundedCents = 0;
    let pendingCents = 0;
    const perLocation = new Map<number, { locationId: number; name: string; revenueCents: number; transactions: number }>();
    for (const loc of locs) {
      perLocation.set(loc.id, { locationId: loc.id, name: loc.name, revenueCents: 0, transactions: 0 });
    }
    for (const row of rows) {
      const amount = row.payment.amountCents;
      if (row.payment.status === 'verified') {
        verifiedCents += amount;
        const bucket = perLocation.get(row.payment.locationId);
        if (bucket) {
          bucket.revenueCents += amount;
          bucket.transactions += 1;
        }
      } else if (row.payment.status === 'refunded') refundedCents += amount;
      else if (row.payment.status === 'pending' || row.payment.status === 'refund_pending') {
        pendingCents += amount;
      }
    }

    res.json({
      summary: { verifiedCents, refundedCents, pendingCents, transactions: rows.length },
      perLocation: Array.from(perLocation.values()).sort((a, b) => b.revenueCents - a.revenueCents),
      transactions: rows.slice(0, 60).map((r) => ({
        id: r.payment.id,
        bookingRef: r.bookingRef,
        locationName: r.locationName,
        amountCents: r.payment.amountCents,
        status: r.payment.status,
        createdAt: r.payment.createdAt,
      })),
    });
  } catch (error) {
    const mapped = mapDatabaseError(error, 'Unable to load platform financials.');
    res.status(mapped.status).json({ error: mapped.message });
  }
});
