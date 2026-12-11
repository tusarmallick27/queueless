import { useCallback, useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, useAuth } from './context/AuthContext';
import { QueueDataProvider } from './context/QueueDataContext';
import { ThemeProvider } from './context/ThemeContext';
import { AuthPages, AuthViewMode } from './pages/AuthPages';
import { CustomerDashboard } from './pages/CustomerDashboard';
import { LandingPage } from './pages/LandingPage';
import { OrgAdminDashboard } from './pages/OrgAdminDashboard';
import { StaffDashboard } from './pages/StaffDashboard';

type AppScreen = 'landing' | 'auth' | 'dashboard';

function parseRouteFromLocation(): { screen: AppScreen; authMode: AuthViewMode } {
  if (typeof window === 'undefined') return { screen: 'landing', authMode: 'signin' };
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  if (path === '/dashboard') return { screen: 'dashboard', authMode: 'signin' };
  if (path === '/login' || path === '/signin') return { screen: 'auth', authMode: 'signin' };
  if (path === '/signup' || path === '/register') return { screen: 'auth', authMode: 'signup' };
  if (path === '/verify') return { screen: 'auth', authMode: 'verify' };
  if (path === '/forgot-password') return { screen: 'auth', authMode: 'forgot' };
  if (path === '/reset-password') return { screen: 'auth', authMode: 'reset' };
  return { screen: 'landing', authMode: 'signin' };
}

function pathForRoute(screen: AppScreen, authMode: AuthViewMode): string {
  if (screen === 'dashboard') return '/dashboard';
  if (screen === 'auth') {
    if (authMode === 'signup') return '/signup';
    if (authMode === 'verify') return '/verify';
    if (authMode === 'forgot') return '/forgot-password';
    if (authMode === 'reset') return '/reset-password';
    return '/login';
  }
  return '/';
}

function QueuelessRouter() {
  const {
    user,
    authReady,
    passwordRecovery,
    authCallbackError,
    authCallbackMode,
    verifiedRedirectToDashboard,
  } = useAuth();

  const initialRoute = parseRouteFromLocation();
  const [screen, setScreen] = useState<AppScreen>(initialRoute.screen);
  const [authMode, setAuthMode] = useState<AuthViewMode>(initialRoute.authMode);

  const navigateTo = useCallback((nextScreen: AppScreen, nextAuthMode: AuthViewMode = 'signin') => {
    setScreen(nextScreen);
    setAuthMode(nextAuthMode);
    if (typeof window !== 'undefined') {
      const targetPath = pathForRoute(nextScreen, nextAuthMode);
      if (window.location.pathname !== targetPath) {
        window.history.pushState({}, '', targetPath);
      }
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const parsed = parseRouteFromLocation();
      setScreen(parsed.screen);
      setAuthMode(parsed.authMode);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (passwordRecovery) {
      navigateTo('auth', 'reset');
      return;
    }
    if (authCallbackError || authCallbackMode) {
      navigateTo('auth', authCallbackMode || 'verify');
      return;
    }
    if (verifiedRedirectToDashboard && user) {
      navigateTo('dashboard');
    }
  }, [passwordRecovery, authCallbackError, authCallbackMode, verifiedRedirectToDashboard, user, navigateTo]);

  // Protected route enforcement after session restoration finishes
  useEffect(() => {
    if (!authReady) return;
    if (screen === 'dashboard' && !user) {
      navigateTo('auth', 'signin');
    }
  }, [authReady, screen, user, navigateTo]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0B1220] text-[#F4F8FC] flex items-center justify-center">
        <div className="space-y-3 text-center">
          <div className="w-8 h-8 border-2 border-[#00C9E8] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-[#9BAEC2]">Restoring QUEUELESS session...</p>
        </div>
      </div>
    );
  }

  if (screen === 'auth' && (!user || passwordRecovery)) {
    return (
      <AuthPages
        initialMode={authMode}
        onBackHome={() => navigateTo('landing')}
        onAuthenticated={() => navigateTo('dashboard')}
      />
    );
  }

  if (screen === 'dashboard' && user) {
    if (user.role === 'customer') {
      return <CustomerDashboard onExitToHome={() => navigateTo('landing')} />;
    }
    if (user.role === 'staff') {
      return <StaffDashboard onExitToHome={() => navigateTo('landing')} />;
    }
    return <OrgAdminDashboard onExitToHome={() => navigateTo('landing')} />;
  }

  // If authenticated user visits /login or /signup while already signed in, route to dashboard
  if (user && screen === 'auth') {
    if (user.role === 'customer') return <CustomerDashboard onExitToHome={() => navigateTo('landing')} />;
    if (user.role === 'staff') return <StaffDashboard onExitToHome={() => navigateTo('landing')} />;
    return <OrgAdminDashboard onExitToHome={() => navigateTo('landing')} />;
  }

  return (
    <LandingPage
      onNavigateAuth={(mode) => {
        if (user) {
          navigateTo('dashboard');
        } else {
          navigateTo('auth', mode);
        }
      }}
      onOpenDashboard={() => {
        if (user) {
          navigateTo('dashboard');
        } else {
          navigateTo('auth', 'signin');
        }
      }}
    />
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <QueueDataProvider>
            <QueuelessRouter />
          </QueueDataProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
