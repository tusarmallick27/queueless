import { useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, DemoAccountKey, useAuth } from './context/AuthContext';
import { QueueDataProvider } from './context/QueueDataContext';
import { ThemeProvider } from './context/ThemeContext';
import { AuthPages, AuthViewMode } from './pages/AuthPages';
import { CustomerDashboard } from './pages/CustomerDashboard';
import { LandingPage } from './pages/LandingPage';
import { OrgAdminDashboard } from './pages/OrgAdminDashboard';
import { StaffDashboard } from './pages/StaffDashboard';

function QueuelessRouter() {
  const {
    user,
    authReady,
    passwordRecovery,
    authCallbackError,
    authCallbackMode,
    verifiedRedirectToDashboard,
    signInDemo,
  } = useAuth();
  const [screen, setScreen] = useState<'landing' | 'auth' | 'dashboard'>('landing');
  const [authMode, setAuthMode] = useState<AuthViewMode>('signin');

  useEffect(() => {
    if (passwordRecovery) {
      setAuthMode('reset');
      setScreen('auth');
      return;
    }
    if (authCallbackError || authCallbackMode) {
      setAuthMode(authCallbackMode || 'verify');
      setScreen('auth');
      return;
    }
    if (verifiedRedirectToDashboard && user) {
      setScreen('dashboard');
    }
  }, [passwordRecovery, authCallbackError, authCallbackMode, verifiedRedirectToDashboard, user]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0B1220] text-[#F4F8FC] flex items-center justify-center">
        <div className="space-y-3 text-center">
          <div className="w-8 h-8 border-2 border-[#00C9E8] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-[#9BAEC2]">Initializing QUEUELESS...</p>
        </div>
      </div>
    );
  }

  const handleQuickDemo = (role: DemoAccountKey) => {
    signInDemo(role);
    setScreen('dashboard');
  };

  if (screen === 'auth' && (!user || passwordRecovery)) {
    return (
      <AuthPages
        initialMode={authMode}
        onBackHome={() => setScreen('landing')}
        onAuthenticated={() => setScreen('dashboard')}
      />
    );
  }

  if (screen === 'dashboard' && user) {
    if (user.role === 'customer') {
      return <CustomerDashboard onExitToHome={() => setScreen('landing')} />;
    }
    if (user.role === 'staff') {
      return <StaffDashboard onExitToHome={() => setScreen('landing')} />;
    }
    return <OrgAdminDashboard onExitToHome={() => setScreen('landing')} />;
  }

  // If authenticated user is on landing page and navigates to auth/dashboard
  if (user && screen === 'auth') {
    if (user.role === 'customer') return <CustomerDashboard onExitToHome={() => setScreen('landing')} />;
    if (user.role === 'staff') return <StaffDashboard onExitToHome={() => setScreen('landing')} />;
    return <OrgAdminDashboard onExitToHome={() => setScreen('landing')} />;
  }

  return (
    <LandingPage
      onNavigateAuth={(mode) => {
        if (user) {
          setScreen('dashboard');
        } else {
          setAuthMode(mode);
          setScreen('auth');
        }
      }}
      onQuickDemo={handleQuickDemo}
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
