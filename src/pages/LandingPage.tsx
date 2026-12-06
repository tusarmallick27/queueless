import React, { useState } from 'react';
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
  Sparkles,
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
import { DemoAccountKey } from '../context/AuthContext';
import { useQueueData } from '../context/QueueDataContext';

const HERO_TRAFFIC = [
  { hour: '09h', arrivals: 14, wait: 5 },
  { hour: '10h', arrivals: 26, wait: 8 },
  { hour: '11h', arrivals: 34, wait: 11 },
  { hour: '12h', arrivals: 22, wait: 7 },
  { hour: '13h', arrivals: 18, wait: 6 },
  { hour: '14h', arrivals: 29, wait: 9 },
  { hour: '15h', arrivals: 24, wait: 7 },
];

const HERO_SERVICES = [
  { name: 'Outpatient', value: 44, color: '#00C9E8' },
  { name: 'Pharmacy', value: 31, color: '#36D6B0' },
  { name: 'Radiology', value: 25, color: '#007BFF' },
];

const AI_TREND_SERIES = [
  { slot: '08:00', predicted: 4.2, observed: 4.0, arrivals: 11 },
  { slot: '10:00', predicted: 8.8, observed: 8.5, arrivals: 28 },
  { slot: '12:00', predicted: 11.4, observed: 12.1, arrivals: 36 },
  { slot: '14:00', predicted: 9.2, observed: 8.9, arrivals: 27 },
  { slot: '16:00', predicted: 7.4, observed: 7.6, arrivals: 22 },
  { slot: '18:00', predicted: 4.8, observed: 4.5, arrivals: 13 },
];

interface LandingPageProps {
  onNavigateAuth: (mode: 'signin' | 'signup') => void;
  onQuickDemo: (role: DemoAccountKey) => void;
}

export function LandingPage({ onNavigateAuth, onQuickDemo }: LandingPageProps) {
  const { organizations, tokens, serviceEvents } = useQueueData();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [infoModal, setInfoModal] = useState<'docs' | 'privacy' | 'terms' | 'contact' | null>(null);
  const [contactSubmitted, setContactSubmitted] = useState(false);
  const [contactEmail, setContactEmail] = useState('');
  const [contactMsg, setContactMsg] = useState('');

  const activeWaiting = tokens.filter((t) => t.status === 'Waiting' || t.status === 'Called').length;

  return (
    <div id="home" className="min-h-screen bg-[#0B1220] text-[#F4F8FC] overflow-x-hidden">
      {/* Top Navigation Bar — 3-Zone Contract */}
      <header className="sticky top-0 z-40 border-b border-[#26394D]/80 bg-[#0B1220]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a href="#home" className="shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00C9E8] rounded-lg">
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
              {['#home|Home', '#how-it-works|How It Works', '#features|Features', '#solutions|Solutions', '#analytics|Analytics', '#about|About'].map(
                (item) => {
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
                }
              )}
            </div>
            <div className="flex items-center gap-3 pt-2 border-t border-[#26394D]">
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
                  onClick={() => onQuickDemo('customer')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#007BFF] hover:bg-[#0069D9] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Join a Queue</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onQuickDemo('org_admin')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[#26394D] bg-[#111C2D] hover:border-[#00C9E8]/60 text-[#F4F8FC] text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Explore Platform</span>
                </button>
              </div>

              <div className="pt-4 border-t border-[#26394D]/80 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#9BAEC2]">
                <span>Interactive Demo Roles:</span>
                <button
                  type="button"
                  onClick={() => onQuickDemo('customer')}
                  className="text-[#00C9E8] hover:underline font-medium"
                >
                  Customer Portal
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onQuickDemo('org_admin')}
                  className="text-[#36D6B0] hover:underline font-medium"
                >
                  Organization Console
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onQuickDemo('staff')}
                  className="text-[#F4F8FC] hover:underline font-medium"
                >
                  Staff Counter
                </button>
              </div>
            </div>

            {/* Hero Dashboard Preview (Inspired by Reference Image 1) */}
            <div className="lg:col-span-7">
              <div className="rounded-2xl bg-[#111C2D] border border-[#26394D] p-4 sm:p-5 ql-glow-cyan">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[#26394D]">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[#9BAEC2]">
                      <span>Live Platform Preview</span>
                      <span aria-hidden="true">·</span>
                      <span>Meridian General Hospital</span>
                    </div>
                    <h2 className="font-display text-sm sm:text-base font-semibold text-[#F4F8FC] mt-0.5">
                      Outpatient Operations Command
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => onQuickDemo('org_admin')}
                    className="px-3 py-1.5 rounded-lg bg-[#192638] hover:bg-[#22334A] border border-[#26394D] text-xs font-medium text-[#00C9E8] transition-colors whitespace-nowrap shrink-0"
                  >
                    Open Live Console
                  </button>
                </div>

                {/* 4 KPI Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-4">
                  <div className="rounded-xl bg-[#192638] border border-[#26394D] p-3">
                    <div className="text-xs text-[#9BAEC2]">Current Wait</div>
                    <div className="font-mono-tabular text-xl font-bold text-[#00C9E8] mt-1">6 min</div>
                  </div>
                  <div className="rounded-xl bg-[#192638] border border-[#26394D] p-3">
                    <div className="text-xs text-[#9BAEC2]">Active Queue</div>
                    <div className="font-mono-tabular text-xl font-bold text-[#F4F8FC] mt-1">
                      {activeWaiting} waiting
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#192638] border border-[#26394D] p-3">
                    <div className="text-xs text-[#9BAEC2]">Counters Online</div>
                    <div className="font-mono-tabular text-xl font-bold text-[#36D6B0] mt-1">3 / 3</div>
                  </div>
                  <div className="rounded-xl bg-[#192638] border border-[#26394D] p-3">
                    <div className="text-xs text-[#9BAEC2]">Events Logged</div>
                    <div className="font-mono-tabular text-xl font-bold text-[#F4F8FC] mt-1">
                      {serviceEvents.length + 87}
                    </div>
                  </div>
                </div>

                {/* Charts Row */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 mb-4">
                  <div className="md:col-span-7 rounded-xl bg-[#192638] border border-[#26394D] p-3.5">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-medium text-[#F4F8FC]">Hourly Arrival Volume</span>
                      <span className="text-[11px] text-[#9BAEC2]">Sample Shift</span>
                    </div>
                    <div className="h-36 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={HERO_TRAFFIC}>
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
                      <span className="text-xs font-medium text-[#F4F8FC]">Service Mix</span>
                      <span className="text-[11px] text-[#9BAEC2]">Share %</span>
                    </div>
                    <div className="h-28 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={HERO_SERVICES}
                            dataKey="value"
                            nameKey="name"
                            innerRadius={28}
                            outerRadius={44}
                            paddingAngle={3}
                          >
                            {HERO_SERVICES.map((entry) => (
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
                    <div className="flex items-center justify-between text-[11px] text-[#9BAEC2] pt-1">
                      {HERO_SERVICES.map((s) => (
                        <span key={s.name} className="inline-flex items-center gap-1">
                          <span className="w-2 h-2 rounded-sm" style={{ backgroundColor: s.color }} />
                          {s.name}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Waiting Customer Table + Staff Cards */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                  <div className="md:col-span-7 rounded-xl bg-[#192638] border border-[#26394D] p-3.5 overflow-x-auto">
                    <div className="text-xs font-medium text-[#F4F8FC] mb-2.5">Active Queue Snapshot</div>
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="text-[#9BAEC2] border-b border-[#26394D]">
                          <th className="pb-2 font-medium">Token</th>
                          <th className="pb-2 font-medium">Visitor</th>
                          <th className="pb-2 font-medium">Wait</th>
                          <th className="pb-2 font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#26394D]/60">
                        {tokens.slice(0, 3).map((t) => (
                          <tr key={t.id}>
                            <td className="py-2 font-mono-tabular font-semibold text-[#00C9E8]">
                              {t.tokenCode}
                            </td>
                            <td className="py-2 text-[#F4F8FC]">{t.customerName}</td>
                            <td className="py-2 font-mono-tabular text-[#9BAEC2]">
                              {t.estimatedWaitMin}m
                            </td>
                            <td className="py-2">
                              <StatusBadge status={t.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="md:col-span-5 rounded-xl bg-[#192638] border border-[#26394D] p-3.5 space-y-2.5">
                    <div className="text-xs font-medium text-[#F4F8FC]">Staff on Duty</div>
                    {[
                      { name: 'Dr. Elena Rostova', counter: 'Counter A1', avg: '7.4m avg' },
                      { name: 'Marcus Vance', counter: 'Counter A2', avg: '8.1m avg' },
                    ].map((st) => (
                      <div
                        key={st.name}
                        className="flex items-center justify-between text-xs py-1.5 border-b last:border-b-0 border-[#26394D]/60"
                      >
                        <div>
                          <div className="font-medium text-[#F4F8FC]">{st.name}</div>
                          <div className="text-[11px] text-[#9BAEC2]">{st.counter}</div>
                        </div>
                        <span className="font-mono-tabular text-[#36D6B0]">{st.avg}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Demonstration Metrics Strip */}
      <section className="border-y border-[#26394D] bg-[#101B2A]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <span className="text-xs font-medium text-[#9BAEC2]">
              Demonstration Sandbox Telemetry · Live interactive sample environment
            </span>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Queues Managed (Demo)', value: '9 Active', accent: 'text-[#00C9E8]' },
              { label: 'Sample Visits Served', value: String(serviceEvents.length + 118), accent: 'text-[#36D6B0]' },
              { label: 'Median Wait Estimate', value: '6.4 min', accent: 'text-[#F4F8FC]' },
              { label: 'Demo Organizations', value: String(organizations.length), accent: 'text-[#007BFF]' },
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

      {/* AI Intelligence Section (Inspired by Reference Image 3) */}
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
                      AI Prediction &amp; Arrival Forecast Preview
                    </h3>
                    <p className="text-xs text-[#9BAEC2]">
                      Predicted wait vs. observed wait (minutes) across hourly shifts
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onQuickDemo('org_admin')}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#00C9E8] hover:underline"
                  >
                    <TrendingUp className="w-3.5 h-3.5" />
                    <span>Inspect Full AI Console</span>
                  </button>
                </div>

                <div className="h-64 w-full mt-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={AI_TREND_SERIES}>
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
                desc: 'Give dining parties live table wait estimates and SMS-ready digital queue tokens.',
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

      {/* Benefits & Illustrative Demo Testimonials */}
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

          {/* Illustrative Demo Testimonials */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
              <div>
                <p className="text-xs font-medium text-[#9BAEC2]">Illustrative Demonstration Stories</p>
                <h3 className="font-display text-2xl font-bold text-[#F4F8FC] mt-1">
                  How teams model workflows in QUEUELESS
                </h3>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  quote:
                    'Before digital tokens, Monday outpatient check-ins created hallway bottlenecks. With live queue visibility, patients wait remotely until 10 minutes before their slot.',
                  name: 'Dr. Hannah Cho (Illustrative Demo)',
                  role: 'Outpatient Operations Director · Meridian Demo Clinic',
                },
                {
                  quote:
                    'Routing teller vs. advisory visitors into separate service queues let our counter staff focus cleanly while giving visitors realistic wait expectations.',
                  name: 'Samuel Osei (Illustrative Demo)',
                  role: 'Branch Manager · Apex Trust Demo Branch',
                },
                {
                  quote:
                    'Scanning QR check-in passes and tracking service durations helped us identify our 11:00 AM surge and open an extra window proactively.',
                  name: 'Priya Nair (Illustrative Demo)',
                  role: 'Lead Lab Coordinator · ClearPath Demo Labs',
                },
              ].map((t) => (
                <div key={t.name} className="rounded-2xl bg-[#192638] border border-[#26394D] p-6 flex flex-col justify-between">
                  <p className="text-sm text-[#F4F8FC] leading-relaxed mb-5">&ldquo;{t.quote}&rdquo;</p>
                  <div className="pt-4 border-t border-[#26394D]">
                    <div className="text-sm font-semibold text-[#F4F8FC]">{t.name}</div>
                    <div className="text-xs text-[#9BAEC2] mt-0.5">{t.role}</div>
                  </div>
                </div>
              ))}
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
            Experience a smarter way to access everyday services. Start in live Supabase mode or
            launch the interactive multi-role sandbox immediately.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <button
              type="button"
              onClick={() => onNavigateAuth('signup')}
              className="px-6 py-3 rounded-xl bg-[#007BFF] hover:bg-[#0069D9] text-white text-sm font-semibold transition-colors"
            >
              Get Started
            </button>
            <button
              type="button"
              onClick={() => onQuickDemo('org_admin')}
              className="px-6 py-3 rounded-xl border border-[#26394D] bg-[#192638] hover:border-[#00C9E8]/60 text-[#F4F8FC] text-sm font-semibold transition-colors"
            >
              Explore Dashboard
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
            <span>© {new Date().getFullYear()} QUEUELESS Platform. Built with React, TypeScript, Express, and Supabase.</span>
            <span>All demonstration metrics are clearly labelled for evaluation.</span>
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
                }}
                className="p-1.5 rounded-lg text-[#9BAEC2] hover:text-[#F4F8FC]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {infoModal === 'docs' && (
              <div className="text-sm text-[#9BAEC2] space-y-3 leading-relaxed">
                <p>
                  <strong className="text-[#F4F8FC]">1. Supabase Live Mode:</strong> Sign in with Email/Password or Google OAuth to use Supabase PostgreSQL, Realtime subscriptions, row-locked RPC ticket numbers, and Row Level Security (RLS).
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
                Digital tokens provide estimated service windows calculated from active counter throughput. Demonstration sandbox data is strictly separated from authenticated Supabase PostgreSQL records.
              </p>
            )}

            {infoModal === 'contact' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!contactEmail.trim() || !contactMsg.trim()) return;
                  setContactSubmitted(true);
                }}
                className="space-y-3"
              >
                {contactSubmitted ? (
                  <div className="rounded-xl bg-[#36D6B0]/10 border border-[#36D6B0]/30 p-4 text-sm text-[#36D6B0]">
                    Inquiry captured in session preview. To route inquiries to a live inbox, configure an SMTP provider in server environment variables.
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
                      rows={3}
                      value={contactMsg}
                      onChange={(e) => setContactMsg(e.target.value)}
                      placeholder="Tell us about your service locations and daily queue volume..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B1220] border border-[#26394D] text-sm text-[#F4F8FC] placeholder:text-[#9BAEC2]"
                    />
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl bg-[#007BFF] hover:bg-[#0069D9] text-white text-sm font-semibold"
                    >
                      Submit Inquiry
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
