import { createClient, SupabaseClient } from '@supabase/supabase-js';

export interface SupabaseConfigStatus {
  configured: boolean;
  url: string;
  appUrl: string;
  googleEnabled: boolean;
  emailAuthEnabled: boolean;
}

let clientPromise: Promise<SupabaseClient | null> | null = null;
let cachedClient: SupabaseClient | null = null;
let configStatus: SupabaseConfigStatus = {
  configured: false,
  url: '',
  appUrl: '',
  googleEnabled: false,
  emailAuthEnabled: true,
};

export function isLocalhostOrigin(urlOrOrigin: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?(\/|$)/i.test(urlOrOrigin.trim());
}

export function getSupabaseSync(): SupabaseClient | null {
  return cachedClient;
}

export function getSupabaseConfigStatus(): SupabaseConfigStatus {
  return configStatus;
}

/**
 * Resolves the canonical redirect origin for Supabase Auth emails and OAuth.
 * - Uses the active browser origin when deployed on a non-localhost domain (e.g. Cloud Run / custom domain).
 * - Falls back to the server-configured APP_URL when the browser origin is local/loopback.
 */
export function getAuthRedirectUrl(): string {
  const browserOrigin =
    typeof window !== 'undefined' && /^https?:\/\//i.test(window.location.origin)
      ? window.location.origin.replace(/\/+$/, '')
      : '';

  if (browserOrigin && !isLocalhostOrigin(browserOrigin)) {
    return browserOrigin;
  }

  if (configStatus.appUrl && !isLocalhostOrigin(configStatus.appUrl)) {
    return configStatus.appUrl.replace(/\/+$/, '');
  }

  return browserOrigin;
}

export async function getSupabaseClient(): Promise<SupabaseClient | null> {
  if (cachedClient) return cachedClient;
  if (clientPromise) return clientPromise;

  clientPromise = (async () => {
    const metaEnv = (import.meta as { env?: Record<string, string | undefined> }).env;
    let url = (metaEnv?.VITE_SUPABASE_URL || '').trim();
    let publishableKey = (metaEnv?.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim();
    let appUrl = (metaEnv?.VITE_APP_URL || '').trim().replace(/\/+$/, '');
    let googleEnabled = false;
    let emailAuthEnabled = true;

    try {
      const res = await fetch('/api/config/supabase');
      if (res.ok) {
        const data = await res.json();
        if (!url && data.url) {
          url = String(data.url).trim();
        }
        if (!publishableKey && data.publishableKey) {
          publishableKey = String(data.publishableKey).trim();
        }
        if (data.appUrl) {
          appUrl = String(data.appUrl).trim().replace(/\/+$/, '');
        }
        googleEnabled = Boolean(data.googleEnabled);
        emailAuthEnabled = data.emailAuthEnabled !== false;
      }
    } catch {
      // Fallback when config endpoint is unreachable
    }

    if (!url || !publishableKey) {
      configStatus = { configured: false, url: '', appUrl, googleEnabled: false, emailAuthEnabled: true };
      return null;
    }

    configStatus = { configured: true, url, appUrl, googleEnabled, emailAuthEnabled };
    cachedClient = createClient(url, publishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
    return cachedClient;
  })();

  return clientPromise;
}
