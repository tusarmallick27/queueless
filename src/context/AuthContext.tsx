import React, { createContext, useContext, useEffect, useState } from 'react';
import { getAuthRedirectUrl, getSupabaseClient, getSupabaseConfigStatus } from '../supabase/client';
import {
  fetchSupabaseUserProfile,
  updateSupabaseUserProfile,
} from '../supabase/supabaseService';
import { BLUEPRINT_LIMITS, UserProfile, UserRole, clampText } from '../types/queueless';

export type CallbackAuthMode = 'signin' | 'verify' | 'forgot' | 'reset';

interface ParsedCallbackUrl {
  error: string | null;
  errorCode: string | null;
  errorDescription: string | null;
  type: string | null;
  code: string | null;
  hasAccessToken: boolean;
  isCallbackPath: boolean;
}

function parseCallbackParams(): ParsedCallbackUrl {
  if (typeof window === 'undefined') {
    return {
      error: null,
      errorCode: null,
      errorDescription: null,
      type: null,
      code: null,
      hasAccessToken: false,
      isCallbackPath: false,
    };
  }

  const searchParams = new URLSearchParams(window.location.search);
  const rawHash = window.location.hash.startsWith('#')
    ? window.location.hash.slice(1)
    : window.location.hash;
  const hashParams = new URLSearchParams(rawHash);

  const getParam = (key: string) => searchParams.get(key) || hashParams.get(key);

  return {
    error: getParam('error'),
    errorCode: getParam('error_code'),
    errorDescription: getParam('error_description'),
    type: getParam('type'),
    code: searchParams.get('code'),
    hasAccessToken: Boolean(hashParams.get('access_token')),
    isCallbackPath: window.location.pathname.replace(/\/+$/, '') === '/auth/callback',
  };
}

function formatSupabaseAuthError(
  errorCode: string | null,
  errorDescription: string | null,
  error: string | null
): string {
  const decoded = errorDescription ? decodeURIComponent(errorDescription.replace(/\+/g, ' ')) : '';
  if (
    errorCode === 'otp_expired' ||
    decoded.toLowerCase().includes('expired') ||
    decoded.toLowerCase().includes('invalid or has expired')
  ) {
    return 'This verification or recovery link has expired or has already been used. Enter your email below to request a new link, or sign in if your account is already confirmed.';
  }
  if (decoded) return decoded;
  if (error === 'access_denied') {
    return 'Email verification link was rejected or expired. Please request a new confirmation email below.';
  }
  return 'Authentication callback failed. Please try signing in or request a new verification email.';
}

function normalizeAuthException(err: unknown, fallback: string): Error {
  const msg = err instanceof Error ? err.message : fallback;
  const lower = msg.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return new Error('Incorrect email or password. Please check your credentials or use Forgot Password.');
  }
  if (lower.includes('user already registered') || lower.includes('already exists')) {
    return new Error('An account with this email already exists. Sign in or reset your password.');
  }
  if (lower.includes('failed to fetch') || lower.includes('networkerror')) {
    return new Error('Network error reaching Supabase Auth. Please check your connection and try again.');
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return new Error('Too many authentication attempts. Please wait a moment and try again.');
  }
  return new Error(msg);
}

function clearAuthParamsFromBrowserUrl() {
  if (typeof window === 'undefined') return;
  const cleanPath = window.location.pathname === '/auth/callback' ? '/' : window.location.pathname;
  window.history.replaceState({}, document.title, cleanPath || '/');
}

interface AuthContextValue {
  user: UserProfile | null;
  authReady: boolean;
  supabaseConfigured: boolean;
  supabaseUrl: string;
  googleEnabled: boolean;
  authRedirectUrl: string;
  passwordRecovery: boolean;
  authCallbackError: string | null;
  authCallbackNotice: string | null;
  authCallbackMode: CallbackAuthMode | null;
  verifiedRedirectToDashboard: boolean;
  clearAuthCallbackState: () => void;
  clearPasswordRecovery: () => void;
  refreshUserProfile: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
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
  changePassword: (newPassword: string) => Promise<void>;
  updateUserProfile: (updates: { displayName: string; phone?: string }) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [supabaseConfigured, setSupabaseConfigured] = useState(false);
  const [supabaseUrl, setSupabaseUrl] = useState('');
  const [googleEnabled, setGoogleEnabled] = useState(false);
  const [authRedirectUrl, setAuthRedirectUrl] = useState('');
  const [passwordRecovery, setPasswordRecovery] = useState(false);
  const [authCallbackError, setAuthCallbackError] = useState<string | null>(null);
  const [authCallbackNotice, setAuthCallbackNotice] = useState<string | null>(null);
  const [authCallbackMode, setAuthCallbackMode] = useState<CallbackAuthMode | null>(null);
  const [verifiedRedirectToDashboard, setVerifiedRedirectToDashboard] = useState(false);

  useEffect(() => {
    let active = true;
    let unsubscribeAuth: (() => void) | null = null;

    const callbackInfo = parseCallbackParams();
    const isAuthCallback = Boolean(
      callbackInfo.error ||
        callbackInfo.errorCode ||
        callbackInfo.hasAccessToken ||
        callbackInfo.code ||
        callbackInfo.type ||
        callbackInfo.isCallbackPath
    );

    (async () => {
      const supabase = await getSupabaseClient();
      if (!active) return;

      const status = getSupabaseConfigStatus();
      setSupabaseConfigured(status.configured);
      setSupabaseUrl(status.url);
      setGoogleEnabled(status.googleEnabled);
      setAuthRedirectUrl(getAuthRedirectUrl());

      if (!supabase) {
        if (callbackInfo.error || callbackInfo.errorCode) {
          setAuthCallbackError(
            formatSupabaseAuthError(
              callbackInfo.errorCode,
              callbackInfo.errorDescription,
              callbackInfo.error
            )
          );
          setAuthCallbackMode(callbackInfo.type === 'recovery' ? 'forgot' : 'verify');
          clearAuthParamsFromBrowserUrl();
        }
        setAuthReady(true);
        return;
      }

      if (callbackInfo.error || callbackInfo.errorCode) {
        setAuthCallbackError(
          formatSupabaseAuthError(
            callbackInfo.errorCode,
            callbackInfo.errorDescription,
            callbackInfo.error
          )
        );
        setAuthCallbackMode(callbackInfo.type === 'recovery' ? 'forgot' : 'verify');
        clearAuthParamsFromBrowserUrl();
      } else if (callbackInfo.code) {
        const { data: existingData } = await supabase.auth.getSession();
        if (!existingData.session) {
          const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(
            callbackInfo.code
          );
          if (exchangeError && active) {
            setAuthCallbackError(
              formatSupabaseAuthError(null, exchangeError.message, 'access_denied')
            );
            setAuthCallbackMode(callbackInfo.type === 'recovery' ? 'forgot' : 'verify');
          }
        }
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (active && session?.user) {
        try {
          const profile = await fetchSupabaseUserProfile(supabase, session.user);
          if (active) {
            setUser(profile);
            if (isAuthCallback && !callbackInfo.error && !callbackInfo.errorCode) {
              if (callbackInfo.type === 'recovery') {
                setPasswordRecovery(true);
                setAuthCallbackMode('reset');
              } else {
                const isEmailVerification =
                  callbackInfo.type === 'signup' || callbackInfo.type === 'email';
                setAuthCallbackNotice(
                  isEmailVerification
                    ? 'Email verified successfully. Your QUEUELESS session is now active.'
                    : 'Signed in successfully. Your QUEUELESS session is now active.'
                );
                setVerifiedRedirectToDashboard(true);
              }
            }
          }
        } catch (err) {
          console.error('Failed loading Supabase profile:', err);
        }
      } else if (
        active &&
        isAuthCallback &&
        !callbackInfo.error &&
        !callbackInfo.errorCode &&
        (callbackInfo.type === 'signup' ||
          callbackInfo.type === 'email' ||
          callbackInfo.isCallbackPath)
      ) {
        setAuthCallbackNotice(
          'Your email verification was processed. Sign in below to open your dashboard.'
        );
        setAuthCallbackMode('signin');
      }

      if (isAuthCallback) {
        clearAuthParamsFromBrowserUrl();
      }

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange(async (event, nextSession) => {
        if (!active) return;
        if (event === 'PASSWORD_RECOVERY') {
          setPasswordRecovery(true);
          setAuthCallbackMode('reset');
        }
        if (nextSession?.user) {
          try {
            const profile = await fetchSupabaseUserProfile(supabase, nextSession.user);
            if (active) setUser(profile);
          } catch (err) {
            console.error('Failed loading Supabase profile on auth change:', err);
          }
        } else if (event === 'SIGNED_OUT') {
          setUser(null);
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

  const resolveEmailRedirectTarget = (): string => {
    const redirectOrigin = getAuthRedirectUrl();
    if (!redirectOrigin) {
      throw new Error('Unable to determine application redirect URL.');
    }
    return redirectOrigin;
  };

  const refreshUserProfile = async () => {
    const supabase = await getSupabaseClient();
    if (!supabase) return;
    const {
      data: { user: sbUser },
    } = await supabase.auth.getUser();
    if (sbUser) {
      const profile = await fetchSupabaseUserProfile(supabase, sbUser);
      setUser(profile);
    }
  };

  const signInWithGoogle = async (): Promise<void> => {
    const supabase = await requireSupabase();
    if (!googleEnabled) {
      throw new Error(
        'Google OAuth is currently disabled in Supabase Dashboard (Authentication -> Providers -> Google). Enable Google Provider and add your Client ID/Secret to use Google Sign-In.'
      );
    }
    const redirectTo = resolveEmailRedirectTarget();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
      },
    });
    if (error) {
      throw normalizeAuthException(error, 'Google OAuth failed.');
    }
  };

  const signInWithEmail = async (email: string, password: string): Promise<UserProfile> => {
    const supabase = await requireSupabase();
    const cleanEmail = email.trim().toLowerCase();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });
    if (error) throw normalizeAuthException(error, 'Unable to sign in.');
    if (!data.user) throw new Error('Authentication did not return a valid user.');
    const profile = await fetchSupabaseUserProfile(supabase, data.user);
    setPasswordRecovery(false);
    setAuthCallbackError(null);
    setAuthCallbackNotice(null);
    setAuthCallbackMode(null);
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
    const cleanEmail = params.email.trim().toLowerCase();
    const safeRequestedRole: UserRole =
      params.role === 'org_admin' || params.role === 'staff' ? params.role : 'customer';
    const emailRedirectTo = resolveEmailRedirectTarget();

    try {
      sessionStorage.setItem('queueless_pending_email', cleanEmail);
    } catch {
      // Ignore storage errors
    }

    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password: params.password,
      options: {
        emailRedirectTo,
        data: {
          display_name: cleanName,
          requested_role: safeRequestedRole,
        },
      },
    });
    if (error) throw normalizeAuthException(error, 'Unable to create account.');

    // Duplicate account prevention when Supabase email confirmation obfuscates existing accounts
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      throw new Error(
        'An account with this email already exists. Please sign in or use Forgot Password to recover access.'
      );
    }

    if (data.session && data.user) {
      const profile = await fetchSupabaseUserProfile(supabase, data.user);
      setUser(profile);
      return { user: profile, requiresEmailVerification: false };
    }

    return { user: null, requiresEmailVerification: true };
  };

  const resendVerificationEmail = async (email: string): Promise<void> => {
    const supabase = await requireSupabase();
    const emailRedirectTo = resolveEmailRedirectTarget();
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim().toLowerCase(),
      options: {
        emailRedirectTo,
      },
    });
    if (error) throw normalizeAuthException(error, 'Failed to resend confirmation email.');
  };

  const sendPasswordReset = async (email: string): Promise<void> => {
    const supabase = await requireSupabase();
    const redirectTo = resolveEmailRedirectTarget();
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo,
    });
    if (error) throw normalizeAuthException(error, 'Unable to send password recovery email.');
  };

  const completePasswordReset = async (newPassword: string): Promise<void> => {
    const supabase = await requireSupabase();
    const { data, error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw normalizeAuthException(error, 'Password update failed.');
    setPasswordRecovery(false);
    setAuthCallbackMode(null);
    if (data.user) {
      const profile = await fetchSupabaseUserProfile(supabase, data.user);
      setUser(profile);
    }
  };

  const changePassword = async (newPassword: string): Promise<void> => {
    const supabase = await requireSupabase();
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw normalizeAuthException(error, 'Failed to update password.');
  };

  const updateUserProfile = async (updates: { displayName: string; phone?: string }) => {
    if (!user) throw new Error('You must be signed in to update your profile.');
    const cleanName = clampText(updates.displayName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX);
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
  };

  const signOut = async () => {
    const supabase = await getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setPasswordRecovery(false);
    setAuthCallbackError(null);
    setAuthCallbackNotice(null);
    setAuthCallbackMode(null);
    setVerifiedRedirectToDashboard(false);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        supabaseConfigured,
        supabaseUrl,
        googleEnabled,
        authRedirectUrl,
        passwordRecovery,
        authCallbackError,
        authCallbackNotice,
        authCallbackMode,
        verifiedRedirectToDashboard,
        clearAuthCallbackState: () => {
          setAuthCallbackError(null);
          setAuthCallbackNotice(null);
          setAuthCallbackMode(null);
          setVerifiedRedirectToDashboard(false);
        },
        clearPasswordRecovery: () => setPasswordRecovery(false),
        refreshUserProfile,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        resendVerificationEmail,
        sendPasswordReset,
        completePasswordReset,
        changePassword,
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
