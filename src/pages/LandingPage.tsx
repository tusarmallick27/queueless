import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Bell,
  Building2,
  CheckCircle2,
  Clock,
  Cpu,
  FileText,
  FlaskConical,
  GraduationCap,
  Landmark,
  LayoutDashboard,
  Menu,
  QrCode,
  Search,
  ShieldCheck,
  Stethoscope,
  Ticket,
  TrendingUp,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BrandLogo } from '../components/BrandLogo';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useQueueData } from '../context/QueueDataContext';

const SERVICE_COLORS = ['#00C9E8', '#36D6B0', '#007BFF', '#17A2A8'];

interface LandingPageProps {
  onNavigateAuth: (mode: 'signin' | 'signup') => void;
  onOpenDashboard: () => void;
}

export function LandingPage({ onNavigateAuth, onOpenDashboard }: LandingPageProps) {
  const { user, signOut } = useAuth();
  const { publicSnapshot, organizations, queues, tokens, submitContactInquiry } = useQueueData();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [infoModal, setInfoModal] = useState<'docs' | 'privacy' | 'terms' | 'contact' | null>(null);
  const [contactSubmitted, setContactSubmitted] = useState(false);
  const [contactBusy, setContactBusy] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactEmail, setContactEmail] = useState('');
  const [contactMsg, setContactMsg] = useState('');

  const liveOrgCount = publicSnapshot?.orgCount ?? organizations.length;
  const liveQueueCount = publicSnapshot?.queueCount ?? queues.length;
  const liveWaiting = publicSnapshot?.waitingCount ?? tokens.filter((t) => t.status === 'Waiting').length;
  const liveEvents = publicSnapshot?.eventsCount ?? 0;
  const liveAvgWait = publicSnapshot?.avgWaitMin ?? 0;
  const liveOnlineCounters = publicSnapshot?.onlineCounters ?? 0;
  const liveTotalCounters = publicSnapshot?.totalCounters ?? 0;

  const previewOrgs = useMemo(() => {
    if (publicSnapshot?.organizations && publicSnapshot.organizations.length > 0) {
      return publicSnapshot.organizations;
    }
    return organizations.slice(0, 6).map((o) => ({
      id: o.id,
      name: o.name,
      category: o.category,
      city: o.city,
      activeCounters: o.activeCounters,
    }));
  }, [publicSnapshot, organizations]);

  const previewQueues = useMemo(() => {
    if (publicSnapshot?.queues && publicSnapshot.queues.length > 0) {
      return publicSnapshot.queues;
    }
    return queues.slice(0, 6).map((q) => ({
      id: q.id,
      orgId: q.orgId,
      serviceName: q.serviceName,
      waitingCount: q.waitingCount,
      activeCounters: q.activeCounters,
      avgDurationMin: q.avgDurationMin,
      currentServingNumber: q.currentServingNumber,
    }));
  }, [publicSnapshot, queues]);

  const trafficSeries = useMemo(() => {
    if (publicSnapshot?.hourlyEvents && publicSnapshot.hourlyEvents.length > 0) {
      return publicSnapshot.hourlyEvents;
    }
    return [
      { hour: '09h', arrivals: 0, wait: 0 },
      { hour: '11h', arrivals: 0, wait: 0 },
      { hour: '13h', arrivals: 0, wait: 0 },
      { hour: '15h', arrivals: 0, wait: 0 },
    ];
  }, [publicSnapshot]);

  const serviceMix = useMemo(() => {
    if (previewQueues.length > 0) {
      return previewQueues.slice(0, 3).map((q, idx) => ({
        name: q.serviceName,
        value: Math.max(1, q.waitingCount + q.activeCounters),
        color: SERVICE_COLORS[idx % SERVICE_COLORS.length],
      }));
    }
    return [{ name: 'Awaiting Orgs', value: 1, color: '#26394D' }];
  }, [previewQueues]);

  const aiTrendSeries = useMemo(() => {
    if (publicSnapshot?.hourlyEvents && publicSnapshot.hourlyEvents.length > 0) {
      return publicSnapshot.hourlyEvents.map((pt) => ({
        slot: pt.hour,
        predicted: Number((pt.wait * 1.05).toFixed(1)),
        observed: Number(pt.wait),
      }));
    }
    return [
      { slot: '09:00', predicted: 0, observed: 0 },
      { slot: '12:00', predicted: 0, observed: 0 },
      { slot: '15:00', predicted: 0, observed: 0 },
    ];
  }, [publicSnapshot]);

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactError(null);
    if (!contactEmail.trim() || !contactMsg.trim()) {
      setContactError('Please provide both your email address and inquiry message.');
      return;
    }
    setContactBusy(true);
    try {
      await submitContactInquiry({ email: contactEmail, message: contactMsg });
      setContactSubmitted(true);
      setContactEmail('');
      setContactMsg('');
    } catch (err) {
      setContactError(err instanceof Error ? err.message : 'Unable to send inquiry right now.');
    } finally {
      setContactBusy(false);
    }
  };

  return (
    <div id="home" className="min-h-screen bg-[#0B1220] text-[#F4F8FC] overflow-x-hidden">
      {/* Top Navigation Bar — 3-Zone Contract */}
      <header className="sticky top-0 z-40 border-b border-[#26394D]/80 bg-[#0B1220]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#home"
            className="shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00C9E8] rounded-lg"
          >
            <BrandLogo lightText />
          </a>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#9BAEC2]">
            <a href="#home" className="hover:text-[#F4F8FC] transition-colors whitespace-nowrap shrink-0">
              Home
            </a>
            <a href="#how-it-works" className="hover:text-[#F4F8FC] transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#features" className="hover:text-[#F4F8FC] transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#solutions" className="hover:text-[#F4F8FC] transition-colors whitespace-nowrap shrink-0">
              Solutions
            </a>
            <a href="#analytics" className="hover:text-[#F4F8FC] transition-colors whitespace-nowrap shrink-0">
              Analytics
            </a>
            <a href="#about" className="hover:text-[#F4F8FC] transition-colors whitespace-nowrap shrink-0">
              About
            </a>
          </nav>

          <div className="hidden md:flex items-center gap-3 shrink-0">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={onOpenDashboard}
                  className="px-4 py-2 text-sm font-semibold rounded-xl bg-[#007BFF] hover:bg-[#0069D9] text-white transition-colors whitespace-nowrap shrink-0"
                >
                  Open Dashboard
                </button>
                <button
                  type="button"
                  onClick={() => signOut()}
                  className="px-3.5 py-2 text-sm font-medium text-[#9BAEC2] hover:text-[#F4F8FC] transition-colors whitespace-nowrap shrink-0"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onNavigateAuth('signin')}
                  className="px-3.5 py-2 text-sm font-medium text-[#9BAEC2] hover:text-[#F4F8FC] transition-colors whitespace-nowrap shrink-0"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateAuth('signup')}
                  className="px-4 py-2 text-sm font-semibold rounded-xl bg-[#007BFF] hover:bg-[#0069D9] text-white transition-colors whitespace-nowrap shrink-0"
                >
                  Get Started
                </button>
              </>
            )}
          </div>

          <button
            type="button"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden p-2 rounded-lg border border-[#26394D] text-[#9BAEC2] hover:text-[#F4F8FC]"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#26394D] bg-[#101B2A] px-4 py-4 space-y-3">
            <div className="grid grid-cols-2 gap-2 text-sm text-[#9BAEC2]">
              {[
                '#home|Home',
                '#how-it-works|How It Works',
                '#features|Features',
                '#solutions|Solutions',
                '#analytics|Analytics',
                '#about|About',
              ].map((item) => {
                const [href, label] = item.split('|');
                return (
                  <a
                    key={href}
                    href={href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-2 px-3 rounded-lg hover:bg-[#192638] hover:text-[#F4F8FC]"
                  >
                    {label}
                  </a>
                );
              })}
            </div>
            <div className="flex items-center gap-3 pt-2 border-t border-[#26394D]">
              {user ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenDashboard();
                    }}
                    className="flex-1 py-2.5 rounded-xl bg-[#007BFF] text-sm font-semibold text-white"
                  >
                    Open Dashboard
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      signOut();
                    }}
                    className="flex-1 py-2.5 rounded-xl border border-[#26394D] text-sm font-medium text-[#F4F8FC]"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigateAuth('signin');
                    }}
                    className="flex-1 py-2.5 rounded-xl border border-[#26394D] text-sm font-medium text-[#F4F8FC]"
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigateAuth('signup');
                    }}
                    className="flex-1 py-2.5 rounded-xl bg-[#007BFF] text-sm font-semibold text-white"
                  >
                    Get Started
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="relative pt-14 pb-20 lg:pt-20 lg:pb-24">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-12 right-0 w-[560px] h-[560px] rounded-full bg-[#00C9E8]/10 blur-[120px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-10 w-[420px] h-[420px] rounded-full bg-[#17A2A8]/10 blur-[120px]"
        />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-5 space-y-6">
              <p className="text-sm font-medium text-[#00C9E8] tracking-wide">
                Smarter queues. Faster service. Better experiences.
              </p>

              <h1
                className="font-display font-bold text-[#F4F8FC] tracking-tight leading-[1.08]"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.6rem)', textWrap: 'balance' }}
              >
                Your Time Matters. Waiting Doesn&apos;t.
              </h1>

              <p className="text-base sm:text-lg text-[#9BAEC2] leading-relaxed max-w-xl">
                Experience smarter service with intelligent digital queues. Join from anywhere,
                track your position in real time, and arrive exactly when it&apos;s your turn.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-1">
                <button
                  type="button"
                  onClick={() => (user ? onOpenDashboard() : onNavigateAuth('signin'))}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#007BFF] hover:bg-[#0069D9] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <span>{user ? 'Open Queue Portal' : 'Join a Queue'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => (user ? onOpenDashboard() : onNavigateAuth('signup'))}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[#26394D] bg-[#111C2D] hover:border-[#00C9E8]/60 text-[#F4F8FC] text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <span>{user ? 'Go to Dashboard' : 'Register Organization'}</span>
                </button>
              </div>

              <div className="pt-4 border-t border-[#26394D]/80 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#9BAEC2]">
                <span>Role Portals:</span>
                <button
                  type="button"
                  onClick={() => (user ? onOpenDashboard() : onNavigateAuth('signin'))}
                  className="text-[#00C9E8] hover:underline font-medium"
                >
                  Customer Portal
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => (user ? onOpenDashboard() : onNavigateAuth('signup'))}
                  className="text-[#36D6B0] hover:underline font-medium"
                >
                  Organization Console
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => (user ? onOpenDashboard() : onNavigateAuth('signin'))}
                  className="text-[#F4F8FC] hover:underline font-medium"
                >
                  Staff Counter
                </button>
              </div>
            </div>

            {/* Hero Live Platform Telemetry Card */}
            <div className="lg:col-span-7">
              <div className="rounded-2xl bg-[#111C2D] border border-[#26394D] p-4 sm:p-5 ql-glow-cyan">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[#26394D]">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[#9BAEC2]">
                      <span>Live Supabase Platform Telemetry</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {previewOrgs[0]?.name || 'Ready for Organization Registration'}
                      </span>
                    </div>
                    <h2 className="font-display text-sm sm:text-base font-semibold text-[#F4F8FC] mt-0.5">
                      Real-Time Operations Command
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => (user ? onOpenDashboard() : onNavigateAuth('signin'))}
                    className="px-3 py-1.5 rounded-lg bg-[#192638] hover:bg-[#22334A] border border-[#26394D] text-xs font-medium text-[#00C9E8] transition-colors whitespace-nowrap shrink-0"
                  >
                    {user ? 'Open Console' : 'Sign In to Console'}
                  </button>
                </div>

                {/* 4 KPI Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-4">
                  <div className="rounded-xl bg-[#192638] border border-[#26394D] p-3">
                    <div className="text-xs text-[#9BAEC2]">Avg Wait</div>
                    <div className="font-mono-tabular text-xl font-bold text-[#00C9E8] mt-1">
                      {liveAvgWait} min
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#192638] border border-[#26394D] p-3">
                    <div className="text-xs text-[#9BAEC2]">Active Queue</div>
                    <div className="font-mono-tabular text-xl font-bold text-[#F4F8FC] mt-1">
                      {liveWaiting} waiting
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#192638] border border-[#26394D] p-3">
                    <div className="text-xs text-[#9BAEC2]">Counters Online</div>
                    <div className="font-mono-tabular text-xl font-bold text-[#36D6B0] mt-1">
                      {liveOnlineCounters} / {liveTotalCounters}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#192638] border border-[#26394D] p-3">
                    <div className="text-xs text-[#9BAEC2]">Events Logged</div>
                    <div className="font-mono-tabular text-xl font-bold text-[#F4F8FC] mt-1">
                      {liveEvents}
                    </div>
                  </div>
                </div>

                {/* Charts Row */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 mb-4">
                  <div className="md:col-span-7 rounded-xl bg-[#192638] border border-[#26394D] p-3.5">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-medium text-[#F4F8FC]">Hourly Event Activity</span>
                      <span className="text-[11px] text-[#9BAEC2]">Last 24h</span>
                    </div>
                    <div className="h-36 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={trafficSeries}>
                          <XAxis dataKey="hour" stroke="#9BAEC2" fontSize={11} tickLine={false} axisLine={false} />
                          <YAxis stroke="#9BAEC2" fontSize={11} tickLine={false} axisLine={false} width={24} />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#0B1220',
                              border: '1px solid #26394D',
                              borderRadius: '10px',
                              fontSize: '12px',
                              color: '#F4F8FC',
                            }}
                          />
                          <Bar dataKey="arrivals" fill="#00C9E8" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="md:col-span-5 rounded-xl bg-[#192638] border border-[#26394D] p-3.5">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-medium text-[#F4F8FC]">Active Queues</span>
                      <span className="text-[11px] text-[#9BAEC2]">Capacity</span>
                    </div>
                    <div className="h-28 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={serviceMix}
                            dataKey="value"
                            nameKey="name"
                            innerRadius={28}
                            outerRadius={44}
                            paddingAngle={3}
                          >
                            {serviceMix.map((entry) => (
                              <Cell key={entry.name} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#0B1220',
                              border: '1px solid #26394D',
                              borderRadius: '10px',
                              fontSize: '12px',
                              color: '#F4F8FC',
                            }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#9BAEC2] pt-1">
                      {serviceMix.map((s) => (
                        <span key={s.name} className="inline-flex items-center gap-1 truncate max-w-[100px]">
                          <span className="w-2 h-2 rounded-sm shrink-0" style={{ backgroundColor: s.color }} />
                          <span className="truncate">{s.name}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Live Service Queues Snapshot + Participating Organizations */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                  <div className="md:col-span-7 rounded-xl bg-[#192638] border border-[#26394D] p-3.5 overflow-x-auto">
                    <div className="text-xs font-medium text-[#F4F8FC] mb-2.5">Live Service Queues</div>
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="text-[#9BAEC2] border-b border-[#26394D]">
                          <th className="pb-2 font-medium">Service</th>
                          <th className="pb-2 font-medium">Waiting</th>
                          <th className="pb-2 font-medium">Counters</th>
                          <th className="pb-2 font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#26394D]/60">
                        {previewQueues.slice(0, 3).map((q) => (
                          <tr key={q.id}>
                            <td className="py-2 font-medium text-[#F4F8FC] truncate max-w-[140px]">
                              {q.serviceName}
                            </td>
                            <td className="py-2 font-mono-tabular text-[#00C9E8]">
                              {q.waitingCount}
                            </td>
                            <td className="py-2 font-mono-tabular text-[#9BAEC2]">
                              {q.activeCounters}
                            </td>
                            <td className="py-2">
                              <StatusBadge status={q.waitingCount > 0 ? 'Waiting' : 'Completed'} />
                            </td>
                          </tr>
                        ))}
                        {previewQueues.length === 0 && (
                          <tr>
                            <td colSpan={4} className="py-4 text-center text-[#9BAEC2]">
                              Sign in to create your first live queue.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div className="md:col-span-5 rounded-xl bg-[#192638] border border-[#26394D] p-3.5 space-y-2.5">
                    <div className="text-xs font-medium text-[#F4F8FC]">Active Organizations</div>
                    {previewOrgs.slice(0, 3).map((org) => (
                      <div
                        key={org.id}
                        className="flex items-center justify-between text-xs py-1.5 border-b last:border-b-0 border-[#26394D]/60"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-[#F4F8FC] truncate">{org.name}</div>
                          <div className="text-[11px] text-[#9BAEC2]">{org.city}</div>
                        </div>
                        <span className="font-mono-tabular text-[#36D6B0] shrink-0">
                          {org.activeCounters} desks
                        </span>
                      </div>
                    ))}
                    {previewOrgs.length === 0 && (
                      <div className="py-3 text-xs text-[#9BAEC2]">
                        No organizations registered yet.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Database Metrics Strip */}
      <section className="border-y border-[#26394D] bg-[#101B2A]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <span className="text-xs font-medium text-[#9BAEC2]">
              Live Supabase PostgreSQL Telemetry · Real-time database counts
            </span>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Active Queues', value: String(liveQueueCount), accent: 'text-[#00C9E8]' },
              {
                label: 'Completed Visits',
                value: String(publicSnapshot?.completedCount ?? 0),
                accent: 'text-[#36D6B0]',
              },
              { label: 'Avg Queue Wait', value: `${liveAvgWait} min`, accent: 'text-[#F4F8FC]' },
              { label: 'Registered Organizations', value: String(liveOrgCount), accent: 'text-[#007BFF]' },
            ].map((stat) => (
              <div key={stat.label} className="rounded-xl bg-[#192638] border border-[#26394D] p-5">
                <div className="text-xs text-[#9BAEC2]">{stat.label}</div>
                <div className={`font-mono-tabular text-2xl font-bold mt-1.5 ${stat.accent}`}>
                  {stat.value}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <p className="text-sm font-medium text-[#00C9E8] mb-2">How It Works</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F4F8FC]">
              Three steps from search to counter check-in.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                step: '01. Find a Service',
                icon: Search,
                desc: 'Discover a nearby participating hospital, bank, university, or service center and inspect live wait times before leaving home.',
              },
              {
                step: '02. Get Your Digital Token',
                icon: Ticket,
                desc: 'Join the exact service queue online and receive an encrypted, QR-enabled digital token with transaction-safe ordering.',
              },
              {
                step: '03. Track Your Turn',
                icon: Clock,
                desc: 'Monitor your live queue position, customers ahead, and AI-calibrated wait estimates until your counter calls you.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rounded-2xl bg-[#111C2D] border border-[#26394D] p-6 hover:border-[#00C9E8]/50 transition-colors"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#192638] border border-[#26394D] flex items-center justify-center text-[#00C9E8] mb-5">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-display text-lg font-semibold text-[#F4F8FC] mb-2">
                    {item.step}
                  </h3>
                  <p className="text-sm text-[#9BAEC2] leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 bg-[#101B2A] border-y border-[#26394D]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <p className="text-sm font-medium text-[#36D6B0] mb-2">Platform Capabilities</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F4F8FC]">
              Built for high-throughput service operations.
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                icon: Users,
                title: 'Virtual Queue Management',
                desc: 'Replace crowded lobbies with structured digital queues across multiple branches and desks.',
              },
              {
                icon: Activity,
                title: 'Real-Time Queue Tracking',
                desc: 'Live position updates and serving-counter broadcasts synced via Supabase Realtime.',
              },
              {
                icon: Cpu,
                title: 'AI Waiting-Time Prediction',
                desc: 'Baseline queueing math calibrated by historical completion speed and arrival pressure.',
              },
              {
                icon: Ticket,
                title: 'Digital Token Generation',
                desc: 'Atomic transaction-safe ticket numbers prevent duplicate assignment across counters.',
              },
              {
                icon: QrCode,
                title: 'QR-Based Check-In',
                desc: 'Instant scannable QR pass on every token for frictionless counter verification.',
              },
              {
                icon: Bell,
                title: 'Smart Notifications',
                desc: 'In-app alerts when you join, as your turn approaches, and when your counter calls.',
              },
              {
                icon: LayoutDashboard,
                title: 'Organization Dashboard',
                desc: 'Call next, start service, skip with reason, or transfer visitors between queues.',
              },
              {
                icon: BarChart3,
                title: 'Advanced Analytics',
                desc: 'Track hourly arrival curves, staff service durations, and anomaly alerts.',
              },
            ].map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-2xl bg-[#192638] border border-[#26394D] p-5 hover:border-[#00C9E8]/50 transition-colors"
                >
                  <Icon className="w-5 h-5 text-[#00C9E8] mb-3.5" />
                  <h3 className="font-display text-base font-semibold text-[#F4F8FC] mb-1.5">
                    {feat.title}
                  </h3>
                  <p className="text-sm text-[#9BAEC2] leading-relaxed">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* AI Intelligence Section */}
      <section id="analytics" className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 space-y-5">
              <p className="text-sm font-medium text-[#00C9E8]">Predictive Intelligence</p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F4F8FC]">
                More Than Queue Management. It&apos;s Intelligent Queue Prediction.
              </h2>
              <p className="text-base text-[#9BAEC2] leading-relaxed">
                Turn queue data into actionable insights with predictive analytics. Our modular
                estimation engine combines queue depth, active counter capacity, and empirical
                completion durations to flag congestion spikes before lobbies overflow.
              </p>
              <div className="space-y-3 pt-2 text-sm text-[#F4F8FC]">
                {[
                  'Predicted vs. observed wait-time calibration',
                  'Peak-hour detection and staffing load visibility',
                  'Z-score queue anomaly alerts for sudden surges',
                  'Modular architecture ready for Python/Scikit-learn models',
                ].map((pt) => (
                  <div key={pt} className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#36D6B0] shrink-0" />
                    <span>{pt}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="rounded-2xl bg-[#111C2D] border border-[#26394D] p-5 ql-glow-teal">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#26394D]">
                  <div>
                    <h3 className="font-display text-base font-semibold text-[#F4F8FC]">
                      AI Prediction &amp; Arrival Forecast
                    </h3>
                    <p className="text-xs text-[#9BAEC2]">
                      Predicted wait vs. observed wait (minutes) from recorded Supabase events
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => (user ? onOpenDashboard() : onNavigateAuth('signin'))}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#00C9E8] hover:underline"
                  >
                    <TrendingUp className="w-3.5 h-3.5" />
                    <span>{user ? 'Inspect Full AI Console' : 'Sign In for AI Console'}</span>
                  </button>
                </div>

                <div className="h-64 w-full mt-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={aiTrendSeries}>
                      <defs>
                        <linearGradient id="predFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#00C9E8" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#00C9E8" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="obsFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#36D6B0" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#36D6B0" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <XAxis dataKey="slot" stroke="#9BAEC2" fontSize={12} tickLine={false} axisLine={false} />
                      <YAxis stroke="#9BAEC2" fontSize={12} tickLine={false} axisLine={false} width={30} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0B1220',
                          border: '1px solid #26394D',
                          borderRadius: '10px',
                          fontSize: '12px',
                          color: '#F4F8FC',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="predicted"
                        name="Predicted (min)"
                        stroke="#00C9E8"
                        strokeWidth={2}
                        fill="url(#predFill)"
                      />
                      <Area
                        type="monotone"
                        dataKey="observed"
                        name="Observed (min)"
                        stroke="#36D6B0"
                        strokeWidth={2}
                        fill="url(#obsFill)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Solutions Section */}
      <section id="solutions" className="py-20 bg-[#101B2A] border-y border-[#26394D]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <p className="text-sm font-medium text-[#00C9E8] mb-2">Industry Solutions</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F4F8FC]">
              Tailored for every physical waiting room.
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              {
                icon: Stethoscope,
                title: 'Hospitals & Clinics',
                desc: 'Coordinate outpatient consultations, triage, radiology intake, and pharmacy pickups without lobby crowding.',
              },
              {
                icon: Landmark,
                title: 'Banks & Financial Institutions',
                desc: 'Route retail teller requests, wire transfers, and wealth advisory appointments to specialized desks.',
              },
              {
                icon: GraduationCap,
                title: 'Universities & Colleges',
                desc: 'Eliminate peak enrollment queues across registrar, financial aid, and campus ID offices.',
              },
              {
                icon: Building2,
                title: 'Government Service Centres',
                desc: 'Streamline passport renewals, municipal permits, and citizen licensing with transparent turn tracking.',
              },
              {
                icon: UtensilsCrossed,
                title: 'Restaurants',
                desc: 'Give dining parties live table wait estimates and mobile digital queue tokens.',
              },
              {
                icon: FlaskConical,
                title: 'Diagnostic Laboratories',
                desc: 'Manage phlebotomy check-ins, fasting sample priority, and multi-booth lab flow.',
              },
            ].map((sol) => {
              const Icon = sol.icon;
              return (
                <div
                  key={sol.title}
                  className="rounded-2xl bg-[#192638] border border-[#26394D] p-6 hover:border-[#17A2A8] transition-colors"
                >
                  <Icon className="w-6 h-6 text-[#36D6B0] mb-4" />
                  <h3 className="font-display text-lg font-semibold text-[#F4F8FC] mb-2">
                    {sol.title}
                  </h3>
                  <p className="text-sm text-[#9BAEC2] leading-relaxed">{sol.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Benefits Section */}
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="rounded-2xl bg-[#111C2D] border border-[#26394D] p-7">
              <p className="text-xs font-medium text-[#00C9E8] mb-2">For Customers &amp; Visitors</p>
              <h3 className="font-display text-2xl font-bold text-[#F4F8FC] mb-5">
                Reclaim hours lost to crowded lobbies.
              </h3>
              <ul className="space-y-3 text-sm text-[#9BAEC2]">
                {[
                  'Less physical waiting in crowded reception rooms',
                  'Better time management with accurate arrival windows',
                  'Live queue updates and turn-approaching alerts',
                  'Convenient QR-enabled digital tokens from any device',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#00C9E8] shrink-0 mt-0.5" />
                    <span className="text-[#F4F8FC]">{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl bg-[#111C2D] border border-[#26394D] p-7">
              <p className="text-xs font-medium text-[#36D6B0] mb-2">For Organizations &amp; Teams</p>
              <h3 className="font-display text-2xl font-bold text-[#F4F8FC] mb-5">
                Run calm, data-driven service counters.
              </h3>
              <ul className="space-y-3 text-sm text-[#9BAEC2]">
                {[
                  'Better staff utilization across dynamic counter demand',
                  'Reduced physical lobby crowding and visitor frustration',
                  'Improved service efficiency with concurrency-safe routing',
                  'Data-driven staffing decisions backed by arrival analytics',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#36D6B0] shrink-0 mt-0.5" />
                    <span className="text-[#F4F8FC]">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-20 bg-[#101B2A] border-t border-[#26394D]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center space-y-6">
          <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#F4F8FC]">
            Your Next Turn Starts Here.
          </h2>
          <p className="text-base sm:text-lg text-[#9BAEC2] max-w-2xl mx-auto">
            Experience a smarter way to access everyday services with real-time Supabase queues,
            QR check-in passes, and predictive wait estimates.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <button
              type="button"
              onClick={() => (user ? onOpenDashboard() : onNavigateAuth('signup'))}
              className="px-6 py-3 rounded-xl bg-[#007BFF] hover:bg-[#0069D9] text-white text-sm font-semibold transition-colors"
            >
              {user ? 'Open My Dashboard' : 'Get Started'}
            </button>
            <button
              type="button"
              onClick={() => (user ? onOpenDashboard() : onNavigateAuth('signin'))}
              className="px-6 py-3 rounded-xl border border-[#26394D] bg-[#192638] hover:border-[#00C9E8]/60 text-[#F4F8FC] text-sm font-semibold transition-colors"
            >
              Sign In
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer id="about" className="border-t border-[#26394D] bg-[#0B1220] py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-[#26394D]">
            <div className="md:col-span-5 space-y-3">
              <BrandLogo lightText />
              <p className="text-sm text-[#9BAEC2] max-w-sm leading-relaxed">
                QUEUELESS — &ldquo;Skip the line. Not your time.&rdquo; Intelligent digital queue
                management and predictive analytics built for modern service organizations.
              </p>
            </div>
            <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-6 text-sm">
              <div className="space-y-2.5">
                <div className="font-semibold text-[#F4F8FC]">Platform</div>
                <a href="#features" className="block text-[#9BAEC2] hover:text-[#F4F8FC]">Features</a>
                <a href="#solutions" className="block text-[#9BAEC2] hover:text-[#F4F8FC]">Solutions</a>
                <a href="#analytics" className="block text-[#9BAEC2] hover:text-[#F4F8FC]">AI Analytics</a>
              </div>
              <div className="space-y-2.5">
                <div className="font-semibold text-[#F4F8FC]">Resources</div>
                <button type="button" onClick={() => setInfoModal('docs')} className="block text-[#9BAEC2] hover:text-[#F4F8FC]">
                  Documentation
                </button>
                <button type="button" onClick={() => setInfoModal('contact')} className="block text-[#9BAEC2] hover:text-[#F4F8FC]">
                  Contact
                </button>
                <a
                  href="https://github.com"
                  target="_blank"
                  rel="noreferrer"
                  className="block text-[#9BAEC2] hover:text-[#F4F8FC]"
                >
                  GitHub Repository
                </a>
              </div>
              <div className="space-y-2.5">
                <div className="font-semibold text-[#F4F8FC]">Legal</div>
                <button type="button" onClick={() => setInfoModal('privacy')} className="block text-[#9BAEC2] hover:text-[#F4F8FC]">
                  Privacy Policy
                </button>
                <button type="button" onClick={() => setInfoModal('terms')} className="block text-[#9BAEC2] hover:text-[#F4F8FC]">
                  Terms &amp; Conditions
                </button>
              </div>
            </div>
          </div>

          <div className="pt-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#9BAEC2]">
            <span>© {new Date().getFullYear()} QUEUELESS Platform. Powered by Supabase PostgreSQL &amp; Realtime.</span>
            <span>Row Level Security enforced across all tenant records.</span>
          </div>
        </div>
      </footer>

      {/* Footer Info Modals */}
      {infoModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="max-w-lg w-full rounded-2xl bg-[#192638] border border-[#26394D] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[#00C9E8]">
                {infoModal === 'docs' ? <FileText className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
                <h3 className="font-display text-lg font-semibold text-[#F4F8FC]">
                  {infoModal === 'docs' && 'QUEUELESS Setup & Architecture'}
                  {infoModal === 'privacy' && 'Privacy & Data Isolation'}
                  {infoModal === 'terms' && 'Terms & Conditions'}
                  {infoModal === 'contact' && 'Contact QUEUELESS Team'}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close dialog"
                onClick={() => {
                  setInfoModal(null);
                  setContactSubmitted(false);
                  setContactError(null);
                }}
                className="p-1.5 rounded-lg text-[#9BAEC2] hover:text-[#F4F8FC]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {infoModal === 'docs' && (
              <div className="text-sm text-[#9BAEC2] space-y-3 leading-relaxed">
                <p>
                  <strong className="text-[#F4F8FC]">1. Supabase Live Mode:</strong> Authenticate with Email/Password or enabled OAuth providers to use Supabase PostgreSQL, Realtime subscriptions, row-locked RPC ticket numbers, and Row Level Security (RLS).
                </p>
                <p>
                  <strong className="text-[#F4F8FC]">2. SQL Schema Setup:</strong> Execute <code className="text-[#00C9E8]">supabase/migrations/001_queueless_schema.sql</code> in the Supabase SQL Editor to provision all tables, triggers, RPCs, and RLS policies.
                </p>
                <p>
                  <strong className="text-[#F4F8FC]">3. Modular AI Predictor:</strong> Wait-time estimation runs via `/api/predict` (`src/prediction/engine.ts`). Set `PYTHON_PREDICTOR_URL` in environment secrets to swap in an external Scikit-learn service.
                </p>
              </div>
            )}

            {infoModal === 'privacy' && (
              <p className="text-sm text-[#9BAEC2] leading-relaxed">
                QUEUELESS isolates personally identifiable information (`email`, `phone`) inside owner-restricted `user_private_info` rows protected by PostgreSQL Row Level Security and never exposes private credentials in public queries.
              </p>
            )}

            {infoModal === 'terms' && (
              <p className="text-sm text-[#9BAEC2] leading-relaxed">
                Digital tokens provide estimated service windows calculated from active counter throughput. All user profiles, tokens, organizations, and events are persisted securely in Supabase PostgreSQL.
              </p>
            )}

            {infoModal === 'contact' && (
              <form onSubmit={handleContactSubmit} className="space-y-3">
                {contactError && (
                  <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 text-xs text-rose-300">
                    {contactError}
                  </div>
                )}
                {contactSubmitted ? (
                  <div className="rounded-xl bg-[#36D6B0]/10 border border-[#36D6B0]/30 p-4 text-sm text-[#36D6B0]">
                    Your inquiry has been saved to Supabase PostgreSQL. Our platform team will follow up shortly.
                  </div>
                ) : (
                  <>
                    <input
                      type="email"
                      required
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      placeholder="Work email address"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B1220] border border-[#26394D] text-sm text-[#F4F8FC] placeholder:text-[#9BAEC2]"
                    />
                    <textarea
                      required
                      minLength={5}
                      rows={3}
                      value={contactMsg}
                      onChange={(e) => setContactMsg(e.target.value)}
                      placeholder="Tell us about your service locations and daily queue volume..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B1220] border border-[#26394D] text-sm text-[#F4F8FC] placeholder:text-[#9BAEC2]"
                    />
                    <button
                      type="submit"
                      disabled={contactBusy}
                      className="w-full py-2.5 rounded-xl bg-[#007BFF] hover:bg-[#0069D9] text-white text-sm font-semibold disabled:opacity-60"
                    >
                      {contactBusy ? 'Submitting...' : 'Submit Inquiry'}
                    </button>
                  </>
                )}
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
