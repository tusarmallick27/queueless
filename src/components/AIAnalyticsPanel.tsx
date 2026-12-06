import React, { useMemo, useState } from 'react';
import { Activity, AlertTriangle, Cpu, SlidersHorizontal, TrendingUp } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useQueueData } from '../context/QueueDataContext';
import { buildHourlyForecast, predictQueueWaitTime } from '../prediction/engine';
import { PredictionOutput } from '../types/queueless';

const SERVICE_COLORS = ['#00C9E8', '#36D6B0', '#007BFF', '#17A2A8', '#F59E0B'];

export function AIAnalyticsPanel() {
  const {
    activeOrgId,
    services,
    queues,
    tokens,
    serviceEvents,
    predictionRecords,
    runPrediction,
  } = useQueueData();

  const orgServices = services.filter((s) => s.orgId === activeOrgId);
  const orgQueues = queues.filter((q) => q.orgId === activeOrgId);
  const orgEvents = serviceEvents.filter((e) => e.orgId === activeOrgId);
  const orgPredictions = predictionRecords.filter((p) => p.orgId === activeOrgId);

  const [simServiceId, setSimServiceId] = useState<string>(orgServices[0]?.id || '');
  const [simCustomersAhead, setSimCustomersAhead] = useState<number>(5);
  const [simCounters, setSimCounters] = useState<number>(2);
  const [simHour, setSimHour] = useState<number>(11);
  const [simOutput, setSimOutput] = useState<PredictionOutput | null>(null);
  const [simLoading, setSimLoading] = useState(false);

  const selectedService = orgServices.find((s) => s.id === simServiceId) || orgServices[0];
  const selectedQueue =
    orgQueues.find((q) => q.serviceId === selectedService?.id) || orgQueues[0];

  const livePrediction = useMemo(() => {
    return (
      simOutput ||
      predictQueueWaitTime({
        orgId: activeOrgId,
        serviceId: selectedService?.id || 'svc_outpatient_triage',
        queueId: selectedQueue?.id || 'q_med_outpatient',
        customersAhead: simCustomersAhead,
        avgServiceDurationMin: selectedService?.avgDurationMin || 8,
        activeCounters: simCounters,
        hourOfDay: simHour,
        historicalEvents: orgEvents,
        recentPredictions: orgPredictions,
      })
    );
  }, [
    simOutput,
    activeOrgId,
    selectedService,
    selectedQueue,
    simCustomersAhead,
    simCounters,
    simHour,
    orgEvents,
    orgPredictions,
  ]);

  const handleSimulate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedService || !selectedQueue) return;
    setSimLoading(true);
    try {
      const out = await runPrediction({
        orgId: activeOrgId,
        serviceId: selectedService.id,
        queueId: selectedQueue.id,
        customersAhead: simCustomersAhead,
        avgServiceDurationMin: selectedService.avgDurationMin,
        activeCounters: simCounters,
        hourOfDay: simHour,
      });
      setSimOutput(out);
    } finally {
      setSimLoading(false);
    }
  };

  // Real calculated metrics from PredictionRecords (no fabricated accuracy %)
  const pairedRecords = orgPredictions.filter(
    (r) => typeof r.actualWaitMin === 'number' && r.predictedWaitMin >= 0
  );
  const realMae =
    pairedRecords.length > 0
      ? Number(
          (
            pairedRecords.reduce(
              (acc, r) => acc + Math.abs((r.actualWaitMin as number) - r.predictedWaitMin),
              0
            ) / pairedRecords.length
          ).toFixed(2)
        )
      : null;
  const anomaliesDetected = orgPredictions.filter((r) => r.anomalyFlag).length;

  const hourlyData = useMemo(() => {
    const waitingCount = tokens.filter(
      (t) => t.orgId === activeOrgId && t.status === 'Waiting'
    ).length;
    const totalCounters = Math.max(
      1,
      orgQueues.reduce((sum, q) => sum + q.activeCounters, 0)
    );
    const avgDur = selectedService?.avgDurationMin || 7;
    return buildHourlyForecast(orgEvents, waitingCount, totalCounters, avgDur);
  }, [orgEvents, tokens, activeOrgId, orgQueues, selectedService]);

  const peakSlot = useMemo(() => {
    return hourlyData.reduce(
      (best, cur) => (cur.arrivals > best.arrivals ? cur : best),
      hourlyData[0]
    );
  }, [hourlyData]);

  const serviceDemand = useMemo(() => {
    return orgServices.map((svc, idx) => {
      const q = orgQueues.find((item) => item.serviceId === svc.id);
      const completed = orgEvents.filter((e) => e.serviceId === svc.id).length;
      const waiting = tokens.filter((t) => t.serviceId === svc.id && t.status === 'Waiting').length;
      return {
        name: svc.name,
        volume: Math.max(1, completed + waiting + (q ? 2 : 0)),
        color: SERVICE_COLORS[idx % SERVICE_COLORS.length],
      };
    });
  }, [orgServices, orgQueues, orgEvents, tokens]);

  return (
    <div className="space-y-6">
      {/* Top 4 Real Calculated Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-5">
          <div className="flex items-center justify-between text-xs text-[#475569] dark:text-[#9BAEC2]">
            <span>Total Predictions Logged</span>
            <Cpu className="w-4 h-4 text-[#00C9E8]" />
          </div>
          <div className="font-mono-tabular text-2xl font-bold mt-2 text-[#007BFF] dark:text-[#00C9E8]">
            {orgPredictions.length}
          </div>
          <div className="text-xs text-[#475569] dark:text-[#9BAEC2] mt-1">
            Active Queueing + EMA Model
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-5">
          <div className="flex items-center justify-between text-xs text-[#475569] dark:text-[#9BAEC2]">
            <span>Mean Absolute Error (MAE)</span>
            <TrendingUp className="w-4 h-4 text-[#36D6B0]" />
          </div>
          <div className="font-mono-tabular text-2xl font-bold mt-2 text-[#17A2A8] dark:text-[#36D6B0]">
            {realMae !== null ? `${realMae} min` : 'Calibrating'}
          </div>
          <div className="text-xs text-[#475569] dark:text-[#9BAEC2] mt-1">
            {pairedRecords.length > 0
              ? `Measured across ${pairedRecords.length} completed pairs`
              : 'Needs completed wait observations'}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-5">
          <div className="flex items-center justify-between text-xs text-[#475569] dark:text-[#9BAEC2]">
            <span>Service Events Processed</span>
            <Activity className="w-4 h-4 text-[#007BFF]" />
          </div>
          <div className="font-mono-tabular text-2xl font-bold mt-2">
            {orgEvents.length}
          </div>
          <div className="text-xs text-[#475569] dark:text-[#9BAEC2] mt-1">
            Peak detected at {peakSlot?.hour || '11:00'} ({peakSlot?.arrivals || 0} visits)
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-5">
          <div className="flex items-center justify-between text-xs text-[#475569] dark:text-[#9BAEC2]">
            <span>Queue Anomalies Flagged</span>
            <AlertTriangle className="w-4 h-4 text-amber-400" />
          </div>
          <div className="font-mono-tabular text-2xl font-bold mt-2 text-amber-500 dark:text-amber-300">
            {anomaliesDetected}
          </div>
          <div className="text-xs text-[#475569] dark:text-[#9BAEC2] mt-1">
            Z-score &ge; 2.0 surge threshold
          </div>
        </div>
      </div>

      {/* Interactive Prediction Simulator + Historical Waiting Trends */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <form
          onSubmit={handleSimulate}
          className="xl:col-span-5 rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-semibold">
                Live Waiting-Time Estimator
              </h3>
              <p className="text-xs text-[#475569] dark:text-[#9BAEC2] mt-0.5">
                Calls `/api/predict` modular estimation service
              </p>
            </div>
            <SlidersHorizontal className="w-4 h-4 text-[#00C9E8]" />
          </div>

          <div className="space-y-3 text-sm">
            <div>
              <label className="block text-xs text-[#475569] dark:text-[#9BAEC2] mb-1">
                Service Queue
              </label>
              <select
                value={selectedService?.id || ''}
                onChange={(e) => {
                  setSimServiceId(e.target.value);
                  setSimOutput(null);
                }}
                className="w-full px-3 py-2 rounded-xl bg-[#EDF1F7] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] text-sm"
              >
                {orgServices.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.avgDurationMin}m avg)
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-[#475569] dark:text-[#9BAEC2] mb-1">
                  Ahead
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={simCustomersAhead}
                  onChange={(e) => {
                    setSimCustomersAhead(Number(e.target.value));
                    setSimOutput(null);
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-[#EDF1F7] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] font-mono-tabular text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-[#475569] dark:text-[#9BAEC2] mb-1">
                  Counters
                </label>
                <input
                  type="number"
                  min={1}
                  max={25}
                  value={simCounters}
                  onChange={(e) => {
                    setSimCounters(Number(e.target.value));
                    setSimOutput(null);
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-[#EDF1F7] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] font-mono-tabular text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-[#475569] dark:text-[#9BAEC2] mb-1">
                  Hour (0–23)
                </label>
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={simHour}
                  onChange={(e) => {
                    setSimHour(Number(e.target.value));
                    setSimOutput(null);
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-[#EDF1F7] dark:bg-[#0B1220] border border-[#DCE4EE] dark:border-[#26394D] font-mono-tabular text-sm"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={simLoading}
            className="w-full py-2.5 rounded-xl bg-[#007BFF] hover:bg-[#0069D9] text-white text-sm font-semibold transition-colors disabled:opacity-60"
          >
            {simLoading ? 'Calculating Prediction...' : 'Run Backend Prediction'}
          </button>

          {/* Transparent Model Readout */}
          <div className="pt-4 border-t border-[#DCE4EE] dark:border-[#26394D] space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#475569] dark:text-[#9BAEC2]">Predicted Wait</span>
              <span className="font-mono-tabular text-lg font-bold text-[#007BFF] dark:text-[#00C9E8]">
                {livePrediction.predictedWaitMin} min
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#475569] dark:text-[#9BAEC2]">Baseline Formula</span>
              <span className="font-mono-tabular">{livePrediction.baselineWaitMin} min</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#475569] dark:text-[#9BAEC2]">Calibration &times; Hour Factor</span>
              <span className="font-mono-tabular">
                {livePrediction.calibrationFactor} &times; {livePrediction.hourMultiplier}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#475569] dark:text-[#9BAEC2]">Model Status</span>
              <span className="text-[#17A2A8] dark:text-[#36D6B0] font-medium">
                {livePrediction.confidenceLabel}
              </span>
            </div>
            {livePrediction.anomalyFlag && livePrediction.anomalyReason && (
              <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 p-2.5 text-amber-600 dark:text-amber-300">
                Anomaly Alert: {livePrediction.anomalyReason}
              </div>
            )}
          </div>
        </form>

        {/* Historical & Forecast Wait Trends */}
        <div className="xl:col-span-7 rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="font-display text-base font-semibold">
                Hourly Customer Arrival &amp; Wait-Time Forecast
              </h3>
              <p className="text-xs text-[#475569] dark:text-[#9BAEC2]">
                Observed shift waits vs. projected queue pressure by hour
              </p>
            </div>
            <span className="text-xs font-mono-tabular text-[#007BFF] dark:text-[#00C9E8]">
              Peak Window: {peakSlot?.hour || '11:00'}
            </span>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={hourlyData}>
                <defs>
                  <linearGradient id="aiWaitGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#00C9E8" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#00C9E8" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="aiArrGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#36D6B0" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#36D6B0" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#26394D" strokeDasharray="3 3" opacity={0.25} />
                <XAxis dataKey="hour" stroke="#9BAEC2" fontSize={12} tickLine={false} axisLine={false} />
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
                  dataKey="predictedWaitMin"
                  name="Predicted Wait (min)"
                  stroke="#00C9E8"
                  strokeWidth={2}
                  fill="url(#aiWaitGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="arrivals"
                  name="Arrivals"
                  stroke="#36D6B0"
                  strokeWidth={2}
                  fill="url(#aiArrGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Service Demand Distribution & Live Prediction Feed */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-5 rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6">
          <h3 className="font-display text-base font-semibold mb-1">
            Service Demand Distribution
          </h3>
          <p className="text-xs text-[#475569] dark:text-[#9BAEC2] mb-4">
            Relative demand across active organization services
          </p>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={serviceDemand}
                  dataKey="volume"
                  nameKey="name"
                  innerRadius={45}
                  outerRadius={75}
                  paddingAngle={3}
                >
                  {serviceDemand.map((item) => (
                    <Cell key={item.name} fill={item.color} />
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
          <div className="space-y-1.5 mt-2">
            {serviceDemand.map((item) => (
              <div key={item.name} className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 truncate">
                  <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: item.color }} />
                  <span className="truncate">{item.name}</span>
                </span>
                <span className="font-mono-tabular font-semibold">{item.volume} visits</span>
              </div>
            ))}
          </div>
        </div>

        <div className="xl:col-span-7 rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6 overflow-x-auto">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-base font-semibold">Live Prediction Feed</h3>
              <p className="text-xs text-[#475569] dark:text-[#9BAEC2]">
                Comparing issued wait forecasts against completed actual wait times
              </p>
            </div>
          </div>

          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#DCE4EE] dark:border-[#26394D] text-[#475569] dark:text-[#9BAEC2]">
                <th className="pb-2.5 font-medium">Time</th>
                <th className="pb-2.5 font-medium">Ahead</th>
                <th className="pb-2.5 font-medium">Counters</th>
                <th className="pb-2.5 font-medium">Predicted</th>
                <th className="pb-2.5 font-medium">Observed</th>
                <th className="pb-2.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE4EE] dark:divide-[#26394D]/60">
              {orgPredictions.slice(0, 8).map((rec) => (
                <tr key={rec.id}>
                  <td className="py-2.5 font-mono-tabular text-[#475569] dark:text-[#9BAEC2]">
                    {new Date(rec.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </td>
                  <td className="py-2.5 font-mono-tabular">{rec.customersAhead}</td>
                  <td className="py-2.5 font-mono-tabular">{rec.activeCounters}</td>
                  <td className="py-2.5 font-mono-tabular font-semibold text-[#007BFF] dark:text-[#00C9E8]">
                    {rec.predictedWaitMin} min
                  </td>
                  <td className="py-2.5 font-mono-tabular">
                    {typeof rec.actualWaitMin === 'number' ? `${rec.actualWaitMin} min` : 'Pending'}
                  </td>
                  <td className="py-2.5">
                    {rec.anomalyFlag ? (
                      <span className="text-amber-500 dark:text-amber-300 font-medium">Anomaly</span>
                    ) : (
                      <span className="text-[#17A2A8] dark:text-[#36D6B0] font-medium">Nominal</span>
                    )}
                  </td>
                </tr>
              ))}
              {orgPredictions.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#475569] dark:text-[#9BAEC2]">
                    No prediction records logged for this organization yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Model Architecture Transparency */}
      <div className="rounded-2xl bg-white dark:bg-[#192638] border border-[#DCE4EE] dark:border-[#26394D] p-6">
        <h3 className="font-display text-sm font-semibold mb-2">
          Transparent Queue Prediction Architecture
        </h3>
        <p className="text-xs text-[#475569] dark:text-[#9BAEC2] leading-relaxed">
          Initial wait estimates use the baseline formula{' '}
          <span className="font-mono-tabular text-[#007BFF] dark:text-[#00C9E8]">
            (Customers Ahead &times; Empirical Service Duration) / Active Counters
          </span>{' '}
          adjusted by historical EMA duration observations and time-of-day load curves. Accuracy metrics (MAE) are strictly computed from real completed pairs—never fabricated. Configure `PYTHON_PREDICTOR_URL` in server environment variables to delegate inference to an external Scikit-learn service.
        </p>
      </div>
    </div>
  );
}
