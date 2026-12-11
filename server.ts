import 'dotenv/config';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { predictQueueWaitTime } from './src/prediction/engine';

const PORT = Number(process.env.PORT) || 3000;

interface CachedProviderFlags {
  checkedAt: number;
  googleEnabled: boolean;
  emailAuthEnabled: boolean;
}

let cachedProviders: CachedProviderFlags | null = null;

async function fetchSupabaseProviderFlags(url: string, publishableKey: string): Promise<{
  googleEnabled: boolean;
  emailAuthEnabled: boolean;
}> {
  if (!url || !publishableKey) {
    return { googleEnabled: false, emailAuthEnabled: true };
  }
  const now = Date.now();
  if (cachedProviders && now - cachedProviders.checkedAt < 60_000) {
    return {
      googleEnabled: cachedProviders.googleEnabled,
      emailAuthEnabled: cachedProviders.emailAuthEnabled,
    };
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(`${url}/auth/v1/settings`, {
      headers: { apikey: publishableKey },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (res.ok) {
      const settings = await res.json();
      const googleEnabled = Boolean(settings?.external?.google);
      const emailAuthEnabled = settings?.external?.email !== false;
      cachedProviders = { checkedAt: now, googleEnabled, emailAuthEnabled };
      return { googleEnabled, emailAuthEnabled };
    }
  } catch {
    // Fallback safely if settings endpoint times out
  }
  return { googleEnabled: false, emailAuthEnabled: true };
}

function isSafeExternalPredictorUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const host = parsed.hostname.toLowerCase();
    if (
      host === '169.254.169.254' ||
      host === 'metadata.google.internal' ||
      host.startsWith('169.254.') ||
      host === '0.0.0.0'
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'queueless-api', timestamp: new Date().toISOString() });
  });

  // Expose public browser-safe Supabase URL, Publishable Key, canonical App URL, and OAuth provider status
  app.get('/api/config/supabase', async (req, res) => {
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

    const providers = await fetchSupabaseProviderFlags(url, publishableKey);

    res.json({
      configured: Boolean(url && publishableKey),
      url,
      publishableKey,
      appUrl,
      googleEnabled: providers.googleEnabled,
      emailAuthEnabled: providers.emailAuthEnabled,
    });
  });

  // --- Modular AI Prediction Endpoint (uses real historical Supabase events passed by client or optional PYTHON_PREDICTOR_URL) ---
  app.post('/api/predict', async (req, res) => {
    const body = req.body || {};
    const orgId = typeof body.orgId === 'string' ? body.orgId.slice(0, 128) : '';
    const serviceId = typeof body.serviceId === 'string' ? body.serviceId.slice(0, 128) : '';
    const queueId = typeof body.queueId === 'string' ? body.queueId.slice(0, 128) : '';
    const customersAhead = Number.isFinite(Number(body.customersAhead))
      ? Math.max(0, Math.min(1000, Number(body.customersAhead)))
      : 0;
    const avgServiceDurationMin = Number.isFinite(Number(body.avgServiceDurationMin))
      ? Math.max(1, Math.min(240, Number(body.avgServiceDurationMin)))
      : 6;
    const activeCounters = Number.isFinite(Number(body.activeCounters))
      ? Math.max(1, Math.min(200, Number(body.activeCounters)))
      : 1;
    const hourOfDay = Number.isFinite(Number(body.hourOfDay))
      ? Math.max(0, Math.min(23, Number(body.hourOfDay)))
      : undefined;

    const payload = {
      orgId,
      serviceId,
      queueId,
      customersAhead,
      avgServiceDurationMin,
      activeCounters,
      hourOfDay,
      historicalEvents: Array.isArray(body.historicalEvents) ? body.historicalEvents.slice(0, 100) : [],
      recentPredictions: Array.isArray(body.recentPredictions) ? body.recentPredictions.slice(0, 100) : [],
    };

    const pythonUrlRaw = (process.env.PYTHON_PREDICTOR_URL || '').trim();
    if (pythonUrlRaw) {
      const safeUrl = isSafeExternalPredictorUrl(pythonUrlRaw);
      if (safeUrl) {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 3000);
          const extRes = await fetch(safeUrl.toString(), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            signal: controller.signal,
          });
          clearTimeout(timer);
          if (extRes.ok) {
            const extJson = await extRes.json();
            res.json(extJson);
            return;
          }
        } catch {
          // Fall through cleanly to built-in statistical engine
        }
      }
    }

    const result = predictQueueWaitTime(payload);
    res.json(result);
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
