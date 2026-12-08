import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  User,
  UserCheck,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { DemoAccountKey, useAuth } from '../context/AuthContext';
import { UserRole } from '../types/queueless';

export type AuthViewMode = 'signin' | 'signup' | 'forgot' | 'reset' | 'verify';

interface AuthPagesProps {
  initialMode: AuthViewMode;
  onBackHome: () => void;
  onAuthenticated: (role: UserRole) => void;
}

export function AuthPages({ initialMode, onBackHome, onAuthenticated }: AuthPagesProps) {
  const {
    supabaseConfigured,
    passwordRecovery,
    authCallbackError,
    authCallbackNotice,
    clearAuthCallbackState,
    signInWithGoogle,
    signInDemo,
    signInWithEmail,
    signUpWithEmail,
    resendVerificationEmail,
    sendPasswordReset,
    completePasswordReset,
  } = useAuth();

  const [mode, setMode] = useState<AuthViewMode>(initialMode);
  const [email, setEmail] = useState(() => {
    try {
      return sessionStorage.getItem('queueless_pending_email') || '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<UserRole>('customer');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(authCallbackError);
  const [notice, setNotice] = useState<string | null>(authCallbackNotice);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (authCallbackError) {
      setError(authCallbackError);
    }
    if (authCallbackNotice) {
      setNotice(authCallbackNotice);
    }
  }, [authCallbackError, authCallbackNotice]);

  useEffect(() => {
    if (passwordRecovery) {
      setMode('reset');
      setNotice('Recovery session verified. Choose a new password below.');
    }
  }, [passwordRecovery]);

  const handleGoogleSignIn = async () => {
    setError(null);
    clearAuthCallbackState();
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
      setBusy(false);
    }
  };

  const handleDemoLogin = (key: DemoAccountKey) => {
    const profile = signInDemo(key);
    onAuthenticated(profile.role);
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    clearAuthCallbackState();
    setBusy(true);
    try {
      const profile = await signInWithEmail(email, password);
      onAuthenticated(profile.role);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid credentials.';
      if (msg.toLowerCase().includes('email not confirmed')) {
        try {
          sessionStorage.setItem('queueless_pending_email', email.trim().toLowerCase());
        } catch {
          // Ignore storage errors
        }
        setMode('verify');
        setNotice('Please confirm your email address using the link sent to your inbox, or resend it below.');
      } else {
        setError(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    clearAuthCallbackState();
    setBusy(true);
    try {
      const res = await signUpWithEmail({ email, password, displayName, role });
      if (res.requiresEmailVerification || !res.user) {
        setNotice(
          `Confirmation email sent to ${email}. Open the verification link in your inbox, then sign in.`
        );
        setMode('verify');
      } else {
        onAuthenticated(res.user.role);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create account.');
    } finally {
      setBusy(false);
    }
  };

  const handleResendVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    clearAuthCallbackState();
    setBusy(true);
    try {
      await resendVerificationEmail(email);
      setNotice(`Verification link re-sent to ${email}. Please check your inbox.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resend verification email.');
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await sendPasswordReset(email);
      setNotice(
        `Password recovery email sent to ${email}. Open the link in your email to set a new password.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send password recovery email.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await completePasswordReset(newPassword);
      setNotice('Password updated successfully. You can now access your dashboard.');
      setMode('signin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password update failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1220] text-[#F4F8FC] flex flex-col justify-between p-4 sm:p-8">
      <div className="max-w-6xl w-full mx-auto flex items-center justify-between">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-2 text-sm text-[#9BAEC2] hover:text-[#F4F8FC] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Landing Page</span>
        </button>
        <BrandLogo lightText size="sm" />
      </div>

      <div className="max-w-5xl w-full mx-auto my-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Main Auth Card */}
        <div className="lg:col-span-7 rounded-2xl bg-[#111C2D] border border-[#26394D] p-6 sm:p-8">
          <div className="mb-6">
            <h1 className="font-display text-2xl font-bold text-[#F4F8FC]">
              {mode === 'signin' && 'Sign in to QUEUELESS'}
              {mode === 'signup' && 'Create your QUEUELESS account'}
              {mode === 'verify' && 'Confirm your email address'}
              {mode === 'forgot' && 'Recover your password'}
              {mode === 'reset' && 'Set a new password'}
            </h1>
            <p className="text-sm text-[#9BAEC2] mt-1">
              {mode === 'signin' && 'Access real-time Supabase PostgreSQL queues or your organization console.'}
              {mode === 'signup' && 'Register as a Customer, Organization Admin, or Staff Member.'}
              {mode === 'verify' && 'Verify your email using the Supabase confirmation link sent to your inbox.'}
              {mode === 'forgot' && 'Send a secure password recovery link to your registered email.'}
              {mode === 'reset' && 'Choose a strong new password for your QUEUELESS account.'}
            </p>
          </div>

          {!supabaseConfigured && (
            <div className="mb-4 rounded-xl bg-amber-500/10 border border-amber-500/30 px-4 py-3 text-xs text-amber-200">
              Supabase environment configuration was not detected yet. Restart the server after saving SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY, or explore immediately with the Demo Sandbox on the right.
            </div>
          )}

          {error && (
            <div className="mb-4 rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-sm text-rose-300">
              {error}
            </div>
          )}

          {notice && (
            <div className="mb-4 rounded-xl bg-[#00C9E8]/10 border border-[#00C9E8]/30 px-4 py-3 text-sm text-[#00C9E8]">
              {notice}
            </div>
          )}

          {(mode === 'signin' || mode === 'signup') && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={handleGoogleSignIn}
                className="w-full py-2.5 px-4 rounded-xl bg-[#192638] hover:bg-[#22334A] border border-[#26394D] text-sm font-semibold text-[#F4F8FC] flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
              >
                <ShieldCheck className="w-4 h-4 text-[#00C9E8]" />
                <span>Continue with Google (Live Supabase Auth)</span>
              </button>

              <div className="relative my-5 flex items-center justify-center">
                <div className="w-full border-t border-[#26394D]" />
                <span className="px-3 bg-[#111C2D] text-xs text-[#9BAEC2] whitespace-nowrap">
                  or use email &amp; password
                </span>
              </div>
            </>
          )}

          {mode === 'signin' && (
            <form onSubmit={handleSignIn} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#9BAEC2] mb-1.5">Email Address</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#9BAEC2] absolute left-3.5 top-3" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@organization.com"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#0B1220] border border-[#26394D] text-sm text-[#F4F8FC] focus:outline-none focus:border-[#00C9E8]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-[#9BAEC2]">Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setNotice(null);
                      clearAuthCallbackState();
                      setMode('forgot');
                    }}
                    className="text-xs text-[#00C9E8] hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#9BAEC2] absolute left-3.5 top-3" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#0B1220] border border-[#26394D] text-sm text-[#F4F8FC] focus:outline-none focus:border-[#00C9E8]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl bg-[#007BFF] hover:bg-[#0069D9] text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {busy ? 'Signing in...' : 'Sign In'}
              </button>

              <p className="text-xs text-[#9BAEC2] text-center pt-2">
                New to QUEUELESS?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setNotice(null);
                    clearAuthCallbackState();
                    setMode('signup');
                  }}
                  className="text-[#00C9E8] font-medium hover:underline"
                >
                  Create an account
                </button>
              </p>
            </form>
          )}

          {mode === 'signup' && (
            <form onSubmit={handleSignUp} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#9BAEC2] mb-1.5">Full Name</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#9BAEC2] absolute left-3.5 top-3" />
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Alex Rivera"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#0B1220] border border-[#26394D] text-sm text-[#F4F8FC] focus:outline-none focus:border-[#00C9E8]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#9BAEC2] mb-1.5">Account Role</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B1220] border border-[#26394D] text-sm text-[#F4F8FC] focus:outline-none focus:border-[#00C9E8]"
                  >
                    <option value="customer">Customer</option>
                    <option value="org_admin">Organization Admin</option>
                    <option value="staff">Staff Member</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#9BAEC2] mb-1.5">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@organization.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B1220] border border-[#26394D] text-sm text-[#F4F8FC] focus:outline-none focus:border-[#00C9E8]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#9BAEC2] mb-1.5">Password (8+ chars)</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a strong password"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B1220] border border-[#26394D] text-sm text-[#F4F8FC] focus:outline-none focus:border-[#00C9E8]"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl bg-[#007BFF] hover:bg-[#0069D9] text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {busy ? 'Creating account...' : 'Create Account'}
              </button>

              <p className="text-xs text-[#9BAEC2] text-center pt-2">
                Already registered?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setNotice(null);
                    clearAuthCallbackState();
                    setMode('signin');
                  }}
                  className="text-[#00C9E8] font-medium hover:underline"
                >
                  Sign in
                </button>
              </p>
            </form>
          )}

          {mode === 'verify' && (
            <form onSubmit={handleResendVerification} className="space-y-4">
              <div className="rounded-xl bg-[#192638] border border-[#26394D] p-4 text-xs text-[#9BAEC2] leading-relaxed">
                Check your email inbox for the confirmation link from Supabase Auth. Once confirmed, click below to sign in or request a fresh link.
              </div>
              <div>
                <label className="block text-xs font-medium text-[#9BAEC2] mb-1.5">Account Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@organization.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B1220] border border-[#26394D] text-sm text-[#F4F8FC]"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl bg-[#17A2A8] hover:bg-[#148B90] text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                <span>{busy ? 'Sending...' : 'Resend Confirmation Email'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setNotice(null);
                  clearAuthCallbackState();
                  setMode('signin');
                }}
                className="w-full text-xs text-[#9BAEC2] hover:text-[#F4F8FC]"
              >
                Back to Sign In
              </button>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#9BAEC2] mb-1.5">Account Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@organization.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B1220] border border-[#26394D] text-sm text-[#F4F8FC]"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl bg-[#007BFF] hover:bg-[#0069D9] text-white text-sm font-semibold"
              >
                {busy ? 'Sending recovery email...' : 'Send Password Reset Link'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setNotice(null);
                  clearAuthCallbackState();
                  setMode('signin');
                }}
                className="w-full text-xs text-[#9BAEC2] hover:text-[#F4F8FC]"
              >
                Back to Sign In
              </button>
            </form>
          )}

          {mode === 'reset' && (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#9BAEC2] mb-1.5">New Password</label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#9BAEC2] absolute left-3.5 top-3" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#0B1220] border border-[#26394D] text-sm text-[#F4F8FC]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#9BAEC2] mb-1.5">Confirm New Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B1220] border border-[#26394D] text-sm text-[#F4F8FC]"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl bg-[#007BFF] hover:bg-[#0069D9] text-white text-sm font-semibold"
              >
                {busy ? 'Updating password...' : 'Update Password'}
              </button>
            </form>
          )}
        </div>

        {/* Demonstration Mode Role Launcher */}
        <div className="lg:col-span-5 rounded-2xl bg-[#192638] border border-[#26394D] p-6 space-y-5">
          <div>
            <div className="flex items-center gap-2 text-[#36D6B0] text-xs font-medium mb-1">
              <UserCheck className="w-4 h-4" />
              <span>Interactive Demonstration Sandbox</span>
            </div>
            <h2 className="font-display text-lg font-bold text-[#F4F8FC]">
              Explore Role Workflows Instantly
            </h2>
            <p className="text-xs text-[#9BAEC2] mt-1 leading-relaxed">
              Test the complete Customer &rarr; Token &rarr; Admin &rarr; Staff &rarr; Customer update lifecycle using clearly isolated demonstration accounts.
            </p>
          </div>

          <div className="space-y-2.5">
            {[
              {
                key: 'customer' as DemoAccountKey,
                title: 'Demo Customer · Alex Rivera',
                desc: 'Browse services, join queues, generate QR tokens, and watch live turns.',
              },
              {
                key: 'org_admin' as DemoAccountKey,
                title: 'Demo Organization Admin · Meridian Health',
                desc: 'Manage live queues, call next tokens, inspect staff metrics & AI analytics.',
              },
              {
                key: 'staff' as DemoAccountKey,
                title: 'Demo Staff Counter · Dr. Elena Rostova',
                desc: 'Operate Counter A1: call next, start service, mark absent, or complete.',
              },
              {
                key: 'platform_admin' as DemoAccountKey,
                title: 'Demo Platform Administrator',
                desc: 'Oversee cross-organization queues and predictive accuracy telemetry.',
              },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => handleDemoLogin(item.key)}
                className="w-full text-left rounded-xl bg-[#111C2D] hover:bg-[#0B1220] border border-[#26394D] hover:border-[#00C9E8]/60 p-3.5 transition-colors"
              >
                <div className="text-sm font-semibold text-[#F4F8FC]">{item.title}</div>
                <div className="text-xs text-[#9BAEC2] mt-0.5">{item.desc}</div>
              </button>
            ))}
          </div>

          <div className="pt-3 border-t border-[#26394D] flex items-start gap-2 text-[11px] text-[#9BAEC2]">
            <CheckCircle2 className="w-4 h-4 text-[#00C9E8] shrink-0 mt-0.5" />
            <span>
              Demo Sandbox data is strictly separated from live Supabase PostgreSQL records.
            </span>
          </div>
        </div>
      </div>

      <div className="max-w-6xl w-full mx-auto text-center text-xs text-[#9BAEC2]">
        QUEUELESS · Secure Role-Based Queue Management
      </div>
    </div>
  );
}
