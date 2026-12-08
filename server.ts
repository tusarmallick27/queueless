import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { createInitialDemoSandbox, DemoSandboxData } from './src/data/demoSeed';
import { predictQueueWaitTime } from './src/prediction/engine';
import { BLUEPRINT_LIMITS, QueueToken, TokenStatus } from './src/types/queueless';

const PORT = Number(process.env.PORT) || 3000;

// --- Shared Demonstration Sandbox State (strictly isolated from production Supabase PostgreSQL) ---
let demoSandbox: DemoSandboxData = createInitialDemoSandbox();

function recalculateQueuePositions(queueId: string) {
  const activeTokens = demoSandbox.tokens
    .filter((t) => t.queueId === queueId && t.status === 'Waiting')
    .sort((a, b) => a.ticketNumber - b.ticketNumber);

  const queue = demoSandbox.queues.find((q) => q.id === queueId);
  const activeCounters = queue ? Math.max(1, queue.activeCounters) : 1;
  const avgDur = queue ? queue.avgDurationMin : 6;

  activeTokens.forEach((tok, idx) => {
    tok.position = idx + 1;
    const pred = predictQueueWaitTime({
      orgId: tok.orgId,
      serviceId: tok.serviceId,
      queueId: tok.queueId,
      customersAhead: idx + 1,
      avgServiceDurationMin: avgDur,
      activeCounters,
      historicalEvents: demoSandbox.serviceEvents,
      recentPredictions: demoSandbox.predictionRecords,
    });
    tok.estimatedWaitMin = pred.predictedWaitMin;
  });

  if (queue) {
    queue.waitingCount = activeTokens.length;
    queue.updatedAt = new Date().toISOString();
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'queueless-api', timestamp: new Date().toISOString() });
  });

  // Expose public browser-safe Supabase URL, Publishable Key, and canonical deployed App URL
  app.get('/api/config/supabase', (req, res) => {
    const url = (
      process.env.SUPABASE_URL ||
      process.env.VITE_SUPABASE_URL ||
      process.env.NEXT_PUBLIC_SUPABASE_URL ||
      ''
    ).trim();
    const publishableKey = (
      process.env.SUPABASE_PUBLISHABLE_KEY ||
      process.env.SUPABASE_PUBLISHABALE_KEY ||
      process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.SUPABASE_ANON_KEY ||
      process.env.VITE_SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.SUPABASE_PUBLIC_KEY ||
      process.env.SUPABASE_PUBLISHABLE_DEFAULT_KEY ||
      ''
    ).trim();

    const isLocalHost = (candidate: string) =>
      /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?(\/|$)/i.test(candidate);

    const normalizeOrigin = (raw?: string) => {
      if (!raw) return '';
      const trimmed = raw.trim().replace(/\/+$/, '');
      if (!trimmed || trimmed === 'MY_APP_URL') return '';
      try {
        const parsed = new URL(trimmed);
        return parsed.origin;
      } catch {
        return '';
      }
    };

    const envAppUrl = normalizeOrigin(process.env.APP_URL || process.env.VITE_APP_URL);
    const forwardedProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https')
      .split(',')[0]
      .trim();
    const forwardedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
      .split(',')[0]
      .trim();
    const reqOrigin = forwardedHost ? normalizeOrigin(`${forwardedProto}://${forwardedHost}`) : '';

    let appUrl = '';
    if (envAppUrl && !isLocalHost(envAppUrl)) {
      appUrl = envAppUrl;
    } else if (reqOrigin && !isLocalHost(reqOrigin)) {
      appUrl = reqOrigin;
    }

    res.json({
      configured: Boolean(url && publishableKey),
      url,
      publishableKey,
      appUrl,
    });
  });

  // --- Modular AI Prediction Endpoint ---
  app.post('/api/predict', (req, res) => {
    const body = req.body || {};
    const orgId = typeof body.orgId === 'string' ? body.orgId : 'org_meridian_health';
    const serviceId = typeof body.serviceId === 'string' ? body.serviceId : 'svc_outpatient_triage';
    const queueId = typeof body.queueId === 'string' ? body.queueId : 'q_med_outpatient';
    const customersAhead = Number.isFinite(Number(body.customersAhead)) ? Number(body.customersAhead) : 0;
    const avgServiceDurationMin = Number.isFinite(Number(body.avgServiceDurationMin))
      ? Number(body.avgServiceDurationMin)
      : 6;
    const activeCounters = Number.isFinite(Number(body.activeCounters)) ? Number(body.activeCounters) : 1;
    const hourOfDay = Number.isFinite(Number(body.hourOfDay)) ? Number(body.hourOfDay) : undefined;

    const result = predictQueueWaitTime({
      orgId,
      serviceId,
      queueId,
      customersAhead,
      avgServiceDurationMin,
      activeCounters,
      hourOfDay,
      historicalEvents: Array.isArray(body.historicalEvents)
        ? body.historicalEvents
        : demoSandbox.serviceEvents,
      recentPredictions: Array.isArray(body.recentPredictions)
        ? body.recentPredictions
        : demoSandbox.predictionRecords,
    });

    res.json(result);
  });

  // --- Shared Demonstration Sandbox API (keeps Demo Customer, Staff, and Admin synchronized) ---
  app.get('/api/demo/state', (_req, res) => {
    res.json(demoSandbox);
  });

  app.post('/api/demo/reset', (_req, res) => {
    demoSandbox = createInitialDemoSandbox();
    res.json(demoSandbox);
  });

  app.post('/api/demo/join-queue', (req, res) => {
    const { orgId, serviceId, customerUid, customerName } = req.body || {};
    const org = demoSandbox.organizations.find((o) => o.id === orgId);
    const service = demoSandbox.services.find((s) => s.id === serviceId && s.orgId === orgId);
    const queue = demoSandbox.queues.find((q) => q.orgId === orgId && q.serviceId === serviceId);
    const branch = demoSandbox.branches.find((b) => b.id === service?.branchId);

    if (!org || !service || !queue || !branch) {
      res.status(404).json({ error: 'Organization, service, or queue not found.' });
      return;
    }

    const safeUid = typeof customerUid === 'string' && customerUid ? customerUid : 'demo_customer';
    const safeName =
      typeof customerName === 'string' && customerName.trim()
        ? customerName.trim().slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX)
        : 'Alex Rivera';

    const ticketNumber = queue.nextTicketNumber;
    queue.nextTicketNumber += 1;
    const waitingAhead = demoSandbox.tokens.filter(
      (t) => t.queueId === queue.id && t.status === 'Waiting'
    ).length;
    const position = waitingAhead + 1;

    const prediction = predictQueueWaitTime({
      orgId: org.id,
      serviceId: service.id,
      queueId: queue.id,
      customersAhead: position,
      avgServiceDurationMin: service.avgDurationMin,
      activeCounters: queue.activeCounters,
      historicalEvents: demoSandbox.serviceEvents,
      recentPredictions: demoSandbox.predictionRecords,
    });

    const now = new Date().toISOString();
    const tokenId = `tok_${service.prefix.toLowerCase()}_${ticketNumber}_${crypto.randomBytes(2).toString('hex')}`;
    const tokenCode = `${service.prefix}-${ticketNumber}`;

    const newToken: QueueToken = {
      id: tokenId,
      tokenCode,
      orgId: org.id,
      orgName: org.name,
      branchId: branch.id,
      branchName: branch.name,
      serviceId: service.id,
      serviceName: service.name,
      customerUid: safeUid,
      customerName: safeName,
      queueId: queue.id,
      ticketNumber,
      position,
      status: 'Waiting',
      estimatedWaitMin: prediction.predictedWaitMin,
      createdAt: now,
      updatedAt: now,
    };

    demoSandbox.tokens.unshift(newToken);
    recalculateQueuePositions(queue.id);

    demoSandbox.predictionRecords.unshift({
      id: `pred_${crypto.randomBytes(4).toString('hex')}`,
      orgId: org.id,
      serviceId: service.id,
      queueId: queue.id,
      customersAhead: position,
      activeCounters: queue.activeCounters,
      predictedWaitMin: prediction.predictedWaitMin,
      modelVersion: prediction.modelName,
      anomalyFlag: prediction.anomalyFlag,
      createdAt: now,
    });

    demoSandbox.notifications.unshift({
      id: `notif_${crypto.randomBytes(4).toString('hex')}`,
      userId: safeUid,
      title: `Token ${tokenCode} Issued`,
      message: `Joined ${service.name} at ${org.name}. Position #${position} · Est. wait ${prediction.predictedWaitMin} min.`,
      type: 'joined',
      tokenId,
      read: false,
      createdAt: now,
    });

    res.status(201).json({ token: newToken, state: demoSandbox });
  });

  app.post('/api/demo/call-next', (req, res) => {
    const { orgId, queueId, counterId, staffUid, staffName } = req.body || {};
    const queue = demoSandbox.queues.find((q) => q.id === queueId && q.orgId === orgId);
    if (!queue) {
      res.status(404).json({ error: 'Queue not found.' });
      return;
    }

    const nextWaiting = demoSandbox.tokens
      .filter((t) => t.queueId === queue.id && t.status === 'Waiting')
      .sort((a, b) => a.ticketNumber - b.ticketNumber)[0];

    if (!nextWaiting) {
      res.status(409).json({ error: 'No customers currently waiting in this queue.' });
      return;
    }

    const counter =
      demoSandbox.counters.find((c) => c.id === counterId) ||
      demoSandbox.counters.find((c) => c.orgId === orgId && c.serviceId === queue.serviceId);

    const now = new Date().toISOString();
    nextWaiting.status = 'Called';
    nextWaiting.position = 0;
    nextWaiting.estimatedWaitMin = 0;
    nextWaiting.counterId = counter?.id || 'cnt_1';
    nextWaiting.counterName = counter?.name || 'Counter 1';
    nextWaiting.staffUid = typeof staffUid === 'string' ? staffUid : 'demo_staff';
    nextWaiting.updatedAt = now;

    queue.currentServingNumber = nextWaiting.ticketNumber;
    if (counter) {
      counter.status = 'Busy';
      counter.currentTokenId = nextWaiting.id;
      counter.updatedAt = now;
    }

    recalculateQueuePositions(queue.id);

    demoSandbox.serviceEvents.unshift({
      id: `ev_${crypto.randomBytes(4).toString('hex')}`,
      orgId: nextWaiting.orgId,
      branchId: nextWaiting.branchId,
      serviceId: nextWaiting.serviceId,
      tokenId: nextWaiting.id,
      tokenCode: nextWaiting.tokenCode,
      staffUid: typeof staffUid === 'string' ? staffUid : 'demo_staff',
      staffName: typeof staffName === 'string' ? staffName : 'Staff Counter',
      eventType: 'Called',
      waitDurationMin: Math.max(1, Math.round((Date.now() - Date.parse(nextWaiting.createdAt)) / 60000)),
      serviceDurationMin: 0,
      createdAt: now,
    });

    demoSandbox.notifications.unshift({
      id: `notif_${crypto.randomBytes(4).toString('hex')}`,
      userId: nextWaiting.customerUid,
      title: `Token ${nextWaiting.tokenCode} Called!`,
      message: `Please proceed to ${nextWaiting.counterName} at ${nextWaiting.orgName}.`,
      type: 'called',
      tokenId: nextWaiting.id,
      read: false,
      createdAt: now,
    });

    res.json({ token: nextWaiting, state: demoSandbox });
  });

  app.post('/api/demo/update-token', (req, res) => {
    const { tokenId, status, skipReason, targetQueueId, staffUid, staffName } = req.body || {};
    const token = demoSandbox.tokens.find((t) => t.id === tokenId);
    if (!token) {
      res.status(404).json({ error: 'Token not found.' });
      return;
    }

    if (['Completed', 'Cancelled', 'Skipped'].includes(token.status)) {
      res.status(409).json({ error: `Token is already in terminal state (${token.status}).` });
      return;
    }

    const now = new Date().toISOString();

    if (targetQueueId && typeof targetQueueId === 'string') {
      const targetQueue = demoSandbox.queues.find((q) => q.id === targetQueueId && q.orgId === token.orgId);
      if (!targetQueue) {
        res.status(404).json({ error: 'Target queue not found in organization.' });
        return;
      }
      const oldQueueId = token.queueId;
      token.queueId = targetQueue.id;
      token.serviceId = targetQueue.serviceId;
      token.serviceName = targetQueue.serviceName;
      token.status = 'Waiting';
      token.ticketNumber = targetQueue.nextTicketNumber;
      targetQueue.nextTicketNumber += 1;
      token.updatedAt = now;
      recalculateQueuePositions(oldQueueId);
      recalculateQueuePositions(targetQueue.id);

      demoSandbox.serviceEvents.unshift({
        id: `ev_${crypto.randomBytes(4).toString('hex')}`,
        orgId: token.orgId,
        branchId: token.branchId,
        serviceId: token.serviceId,
        tokenId: token.id,
        tokenCode: token.tokenCode,
        staffUid: typeof staffUid === 'string' ? staffUid : 'demo_org_admin',
        staffName: typeof staffName === 'string' ? staffName : 'Queue Supervisor',
        eventType: 'Transferred',
        waitDurationMin: 0,
        serviceDurationMin: 0,
        createdAt: now,
      });
      res.json({ token, state: demoSandbox });
      return;
    }

    const allowed: TokenStatus[] = ['Waiting', 'Called', 'Serving', 'Completed', 'Cancelled', 'Skipped'];
    if (!allowed.includes(status)) {
      res.status(400).json({ error: 'Invalid status transition.' });
      return;
    }

    token.status = status;
    token.updatedAt = now;

    if (status === 'Skipped' && typeof skipReason === 'string') {
      token.skipReason = skipReason.trim().slice(0, BLUEPRINT_LIMITS.SKIP_REASON_MAX) || 'No-show at counter';
    }

    if (status === 'Serving') {
      token.position = 0;
      token.estimatedWaitMin = 0;
      const queue = demoSandbox.queues.find((q) => q.id === token.queueId);
      if (queue) queue.currentServingNumber = token.ticketNumber;
    }

    if (status === 'Completed' || status === 'Cancelled' || status === 'Skipped') {
      token.position = 0;
      token.estimatedWaitMin = 0;

      const counter = demoSandbox.counters.find((c) => c.currentTokenId === token.id);
      if (counter) {
        counter.status = 'Online';
        counter.currentTokenId = undefined;
        counter.updatedAt = now;
      }

      const waitMin = Math.max(1, Math.round((Date.now() - Date.parse(token.createdAt)) / 60000));
      const serviceMin = status === 'Completed' ? Math.max(2, Math.min(18, Math.round(waitMin * 0.65))) : 0;

      if (status === 'Completed') {
        const staffRec = demoSandbox.staff.find((s) => s.uid === (staffUid || token.staffUid));
        if (staffRec) {
          staffRec.servedCount += 1;
          staffRec.avgServiceMin = Number(
            ((staffRec.avgServiceMin * 0.8) + serviceMin * 0.2).toFixed(1)
          );
          staffRec.updatedAt = now;
        }
        const pred = demoSandbox.predictionRecords.find(
          (p) => p.queueId === token.queueId && p.actualWaitMin === undefined
        );
        if (pred) pred.actualWaitMin = waitMin;
      }

      demoSandbox.serviceEvents.unshift({
        id: `ev_${crypto.randomBytes(4).toString('hex')}`,
        orgId: token.orgId,
        branchId: token.branchId,
        serviceId: token.serviceId,
        tokenId: token.id,
        tokenCode: token.tokenCode,
        staffUid: typeof staffUid === 'string' ? staffUid : token.staffUid || 'demo_staff',
        staffName: typeof staffName === 'string' ? staffName : 'Staff Operator',
        eventType: status,
        waitDurationMin: waitMin,
        serviceDurationMin: serviceMin,
        createdAt: now,
      });

      demoSandbox.notifications.unshift({
        id: `notif_${crypto.randomBytes(4).toString('hex')}`,
        userId: token.customerUid,
        title: `Token ${token.tokenCode} ${status}`,
        message:
          status === 'Completed'
            ? `Your service at ${token.orgName} is complete.`
            : status === 'Skipped'
              ? `Token ${token.tokenCode} was skipped (${token.skipReason || 'Absent'}).`
              : `Token ${token.tokenCode} was cancelled.`,
        type: status === 'Completed' ? 'completed' : 'cancelled',
        tokenId: token.id,
        read: false,
        createdAt: now,
      });
    }

    recalculateQueuePositions(token.queueId);
    res.json({ token, state: demoSandbox });
  });

  app.post('/api/demo/notifications/read', (req, res) => {
    const { userId } = req.body || {};
    demoSandbox.notifications.forEach((n) => {
      if (!userId || n.userId === userId) n.read = true;
    });
    res.json({ notifications: demoSandbox.notifications });
  });

  // --- Vite Middleware (Dev) or Static Dist (Prod) ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`QUEUELESS server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start QUEUELESS server:', err);
  process.exit(1);
});
