import { createClient, SupabaseClient } from '@supabase/supabase-js';

let clientPromise: Promise<SupabaseClient | null> | null = null;
let cachedClient: SupabaseClient | null = null;
let configStatus: { configured: boolean; url: string } = { configured: false, url: '' };

export function getSupabaseSync(): SupabaseClient | null {
  return cachedClient;
}

export function getSupabaseConfigStatus(): { configured: boolean; url: string } {
  return configStatus;
}

export async function getSupabaseClient(): Promise<SupabaseClient | null> {
  if (cachedClient) return cachedClient;
  if (clientPromise) return clientPromise;

  clientPromise = (async () => {
    let url = (import.meta.env.VITE_SUPABASE_URL || '').trim();
    let publishableKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim();

    if (!url || !publishableKey) {
      try {
        const res = await fetch('/api/config/supabase');
        if (res.ok) {
          const data = await res.json();
          if (data.url && data.publishableKey) {
            url = String(data.url).trim();
            publishableKey = String(data.publishableKey).trim();
          }
        }
      } catch {
        // Fallback when config endpoint is unreachable
      }
    }

    if (!url || !publishableKey) {
      configStatus = { configured: false, url: '' };
      return null;
    }

    configStatus = { configured: true, url };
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
