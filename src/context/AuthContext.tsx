import React, { createContext, useContext, useEffect, useState } from 'react';
import { getSupabaseClient, getSupabaseConfigStatus } from '../supabase/client';
import {
  fetchSupabaseUserProfile,
  updateSupabaseUserProfile,
} from '../supabase/supabaseService';
import { BLUEPRINT_LIMITS, UserProfile, UserRole, clampText } from '../types/queueless';

export type DemoAccountKey = 'customer' | 'org_admin' | 'staff' | 'platform_admin';

export const DEMO_ACCOUNTS: Record<DemoAccountKey, UserProfile> = {
  customer: {
    uid: 'demo_customer',
    displayName: 'Alex Rivera',
    email: 'alex.rivera@demo.queueless.app',
    phone: '+1 (415) 555-0142',
    emailVerified: true,
    role: 'customer',
    authMode: 'demo',
    createdAt: new Date(Date.now() - 86400000 * 30).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  org_admin: {
    uid: 'demo_org_admin',
    displayName: 'Dr. Catherine Mercer',
    email: 'admin@meridianhealth.demo',
    phone: '+1 (415) 555-0199',
    emailVerified: true,
    role: 'org_admin',
    orgId: 'org_meridian_health',
    branchId: 'br_meridian_main',
    authMode: 'demo',
    createdAt: new Date(Date.now() - 86400000 * 90).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  staff: {
    uid: 'demo_staff',
    displayName: 'Dr. Elena Rostova',
    email: 'elena.rostova@meridianhealth.demo',
    phone: '+1 (415) 555-0164',
    emailVerified: true,
    role: 'staff',
    orgId: 'org_meridian_health',
    branchId: 'br_meridian_main',
    assignedCounterId: 'cnt_med_1',
    assignedServiceId: 'svc_outpatient_triage',
    authMode: 'demo',
    createdAt: new Date(Date.now() - 86400000 * 60).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  platform_admin: {
    uid: 'demo_platform_admin',
    displayName: 'Platform Operations Lead',
    email: 'ops@queueless.demo',
    emailVerified: true,
    role: 'platform_admin',
    orgId: 'org_meridian_health',
    branchId: 'br_meridian_main',
    authMode: 'demo',
    createdAt: new Date(Date.now() - 86400000 * 120).toISOString(),
    updatedAt: new Date().toISOString(),
  },
};

interface AuthContextValue {
  user: UserProfile | null;
  authReady: boolean;
  supabaseConfigured: boolean;
  passwordRecovery: boolean;
  clearPasswordRecovery: () => void;
  signInWithGoogle: () => Promise<void>;
  signInDemo: (account: DemoAccountKey) => UserProfile;
  signInWithEmail: (email: string, password: string) => Promise<UserProfile>;
  signUpWithEmail: (params: {
    email: string;
    password: string;
    displayName: string;
    role: UserRole;
  }) => Promise<{ user: UserProfile | null; requiresEmailVerification: boolean }>;
  resendVerificationEmail: (email: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  completePasswordReset: (newPassword: string) => Promise<void>;
  updateUserProfile: (updates: { displayName: string; phone?: string }) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [supabaseConfigured, setSupabaseConfigured] = useState(false);
  const [passwordRecovery, setPasswordRecovery] = useState(false);

  useEffect(() => {
    let active = true;
    let unsubscribeAuth: (() => void) | null = null;

    (async () => {
      const supabase = await getSupabaseClient();
      if (!active) return;

      const status = getSupabaseConfigStatus();
      setSupabaseConfigured(status.configured);

      if (!supabase) {
        setAuthReady(true);
        return;
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (active && session?.user) {
        try {
          const profile = await fetchSupabaseUserProfile(supabase, session.user);
          if (active) setUser(profile);
        } catch (err) {
          console.error('Failed loading Supabase profile:', err);
        }
      }

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange(async (event, nextSession) => {
        if (!active) return;
        if (event === 'PASSWORD_RECOVERY') {
          setPasswordRecovery(true);
        }
        if (nextSession?.user) {
          try {
            const profile = await fetchSupabaseUserProfile(supabase, nextSession.user);
            if (active) setUser(profile);
          } catch (err) {
            console.error('Failed loading Supabase profile on auth change:', err);
          }
        } else if (event === 'SIGNED_OUT') {
          setUser((prev) => (prev?.authMode === 'supabase' ? null : prev));
        }
      });

      unsubscribeAuth = () => subscription.unsubscribe();
      if (active) setAuthReady(true);
    })();

    return () => {
      active = false;
      if (unsubscribeAuth) unsubscribeAuth();
    };
  }, []);

  const requireSupabase = async () => {
    const supabase = await getSupabaseClient();
    if (!supabase) {
      throw new Error(
        'Supabase is not configured. Ensure SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY are set in environment secrets.'
      );
    }
    return supabase;
  };

  const signInWithGoogle = async (): Promise<void> => {
    const supabase = await requireSupabase();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
      },
    });
    if (error) {
      throw new Error(error.message);
    }
  };

  const signInDemo = (account: DemoAccountKey): UserProfile => {
    const demoUser = { ...DEMO_ACCOUNTS[account], updatedAt: new Date().toISOString() };
    setPasswordRecovery(false);
    setUser(demoUser);
    return demoUser;
  };

  const signInWithEmail = async (email: string, password: string): Promise<UserProfile> => {
    const supabase = await requireSupabase();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) throw new Error(error.message);
    if (!data.user) throw new Error('Authentication did not return a valid user.');
    const profile = await fetchSupabaseUserProfile(supabase, data.user);
    setPasswordRecovery(false);
    setUser(profile);
    return profile;
  };

  const signUpWithEmail = async (params: {
    email: string;
    password: string;
    displayName: string;
    role: UserRole;
  }): Promise<{ user: UserProfile | null; requiresEmailVerification: boolean }> => {
    const supabase = await requireSupabase();
    const cleanName = clampText(params.displayName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX);
    const safeRequestedRole: UserRole =
      params.role === 'org_admin' || params.role === 'staff' ? params.role : 'customer';

    const { data, error } = await supabase.auth.signUp({
      email: params.email.trim().toLowerCase(),
      password: params.password,
      options: {
        emailRedirectTo: window.location.origin,
        data: {
          display_name: cleanName,
          requested_role: safeRequestedRole,
        },
      },
    });
    if (error) throw new Error(error.message);

    if (data.session && data.user) {
      const profile = await fetchSupabaseUserProfile(supabase, data.user);
      setUser(profile);
      return { user: profile, requiresEmailVerification: false };
    }

    return { user: null, requiresEmailVerification: true };
  };

  const resendVerificationEmail = async (email: string): Promise<void> => {
    const supabase = await requireSupabase();
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim().toLowerCase(),
      options: {
        emailRedirectTo: window.location.origin,
      },
    });
    if (error) throw new Error(error.message);
  };

  const sendPasswordReset = async (email: string): Promise<void> => {
    const supabase = await requireSupabase();
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: window.location.origin,
    });
    if (error) throw new Error(error.message);
  };

  const completePasswordReset = async (newPassword: string): Promise<void> => {
    const supabase = await requireSupabase();
    const { data, error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw new Error(error.message);
    setPasswordRecovery(false);
    if (data.user) {
      const profile = await fetchSupabaseUserProfile(supabase, data.user);
      setUser(profile);
    }
  };

  const updateUserProfile = async (updates: { displayName: string; phone?: string }) => {
    if (!user) return;
    const cleanName = clampText(updates.displayName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX);

    if (user.authMode === 'supabase') {
      const supabase = await requireSupabase();
      await supabase.auth.updateUser({ data: { display_name: cleanName } });
      await updateSupabaseUserProfile(supabase, user.uid, {
        displayName: cleanName,
        phone: updates.phone,
      });
      setUser({
        ...user,
        displayName: cleanName,
        phone: updates.phone ?? user.phone,
        updatedAt: new Date().toISOString(),
      });
      return;
    }

    // Demo mode profile update in state
    setUser({
      ...user,
      displayName: cleanName,
      phone: updates.phone ?? user.phone,
      updatedAt: new Date().toISOString(),
    });
  };

  const signOut = async () => {
    if (user?.authMode === 'supabase') {
      const supabase = await getSupabaseClient();
      if (supabase) {
        await supabase.auth.signOut();
      }
    }
    setPasswordRecovery(false);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        supabaseConfigured,
        passwordRecovery,
        clearPasswordRecovery: () => setPasswordRecovery(false),
        signInWithGoogle,
        signInDemo,
        signInWithEmail,
        signUpWithEmail,
        resendVerificationEmail,
        sendPasswordReset,
        completePasswordReset,
        updateUserProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
