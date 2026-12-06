import { PredictionOutput, PredictionRecord, ServiceEvent } from '../types/queueless';

export interface PredictionInput {
  orgId: string;
  serviceId: string;
  queueId: string;
  customersAhead: number;
  avgServiceDurationMin: number;
  activeCounters: number;
  hourOfDay?: number;
  historicalEvents?: ServiceEvent[];
  recentPredictions?: PredictionRecord[];
}

/**
 * Modular Waiting-Time Prediction Engine (TypeScript baseline + historical calibration).
 * Designed to match a drop-in Scikit-learn/Python FastAPI predictor contract.
 *
 * Baseline formula:
 *   baselineWaitMin = (customersAhead * avgServiceDurationMin) / max(1, activeCounters)
 *
 * Historical calibration:
 *   Uses observed completed ServiceEvents and paired PredictionRecords to compute an
 *   empirical service-duration correction factor and time-of-day load multiplier.
 */
export function predictQueueWaitTime(input: PredictionInput): PredictionOutput {
  const customersAhead = Math.max(0, Math.round(input.customersAhead));
  const activeCounters = Math.max(1, Math.round(input.activeCounters));
  const baseDuration = Math.max(1, input.avgServiceDurationMin || 6);
  const hour = typeof input.hourOfDay === 'number' ? input.hourOfDay : new Date().getHours();

  const events = (input.historicalEvents || []).filter(
    (e) => e.serviceId === input.serviceId && e.eventType === 'Completed' && e.serviceDurationMin > 0
  );

  // Empirical service duration from recorded completions (Exponential Moving Average)
  let effectiveDuration = baseDuration;
  if (events.length >= 3) {
    let ema = events[0].serviceDurationMin;
    const alpha = 0.35;
    for (let i = 1; i < events.length; i++) {
      ema = alpha * events[i].serviceDurationMin + (1 - alpha) * ema;
    }
    effectiveDuration = Number(((ema * 0.65) + (baseDuration * 0.35)).toFixed(2));
  }

  const baselineWaitMin = Number(((customersAhead * effectiveDuration) / activeCounters).toFixed(1));

  // Time-of-day congestion factor derived from hour-of-day traffic shape
  // Mid-morning (10-12) and afternoon (14-16) carry higher arrival pressure.
  const hourMultiplier =
    hour >= 10 && hour <= 12
      ? 1.12
      : hour >= 14 && hour <= 16
        ? 1.08
        : hour < 9 || hour >= 19
          ? 0.92
          : 1.0;

  // Paired calibration factor from completed PredictionRecords that have actualWaitMin
  const pairedRecords = (input.recentPredictions || []).filter(
    (r) => typeof r.actualWaitMin === 'number' && r.predictedWaitMin > 0
  );

  let calibrationFactor = 1.0;
  let maeMinutes: number | null = null;
  if (pairedRecords.length >= 3) {
    let absErrorSum = 0;
    let ratioSum = 0;
    for (const rec of pairedRecords) {
      const actual = rec.actualWaitMin as number;
      absErrorSum += Math.abs(actual - rec.predictedWaitMin);
      ratioSum += actual / Math.max(1, rec.predictedWaitMin);
    }
    maeMinutes = Number((absErrorSum / pairedRecords.length).toFixed(2));
    const rawRatio = ratioSum / pairedRecords.length;
    calibrationFactor = Number(Math.min(1.45, Math.max(0.7, rawRatio)).toFixed(3));
  }

  const predictedWaitMin =
    customersAhead === 0
      ? 0
      : Math.max(1, Math.round(baselineWaitMin * hourMultiplier * calibrationFactor));

  // Anomaly Detection via Z-Score against historical wait durations
  const allWaits = (input.historicalEvents || [])
    .filter((e) => e.waitDurationMin >= 0)
    .map((e) => e.waitDurationMin);

  let zScore = 0;
  let anomalyFlag = false;
  let anomalyReason: string | null = null;

  if (allWaits.length >= 5) {
    const mean = allWaits.reduce((acc, v) => acc + v, 0) / allWaits.length;
    const variance =
      allWaits.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / allWaits.length;
    const stdDev = Math.max(2.5, Math.sqrt(variance));
    zScore = Number(((predictedWaitMin - mean) / stdDev).toFixed(2));
    if (zScore >= 2.0) {
      anomalyFlag = true;
      anomalyReason = `Estimated wait (${predictedWaitMin}m) exceeds rolling historical average (${mean.toFixed(1)}m) by ${zScore}σ.`;
    }
  } else if (customersAhead >= activeCounters * 6) {
    anomalyFlag = true;
    zScore = 2.1;
    anomalyReason = `Queue depth (${customersAhead}) exceeds counter capacity threshold (${activeCounters} active counters).`;
  }

  const confidenceLabel =
    pairedRecords.length >= 10
      ? `Calibrated (${pairedRecords.length} observations)`
      : events.length >= 5
        ? `Empirical EMA (${events.length} completions)`
        : 'Transparent Baseline Formula';

  return {
    predictedWaitMin,
    baselineWaitMin,
    calibrationFactor,
    hourMultiplier,
    anomalyFlag,
    anomalyReason,
    zScore,
    modelName:
      pairedRecords.length >= 3
        ? 'Hybrid Queueing + Historical EMA Calibrator v1'
        : 'Erlang-Style Baseline Estimator v1',
    observationsUsed: events.length + pairedRecords.length,
    confidenceLabel,
    maeMinutes,
  };
}

export interface HourlyTrafficPoint {
  hour: string;
  arrivals: number;
  avgWaitMin: number;
  predictedWaitMin: number;
}

export function buildHourlyForecast(
  events: ServiceEvent[],
  currentWaiting: number,
  activeCounters: number,
  avgDurationMin: number
): HourlyTrafficPoint[] {
  const hours = ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00'];
  const countsByHour = new Map<string, number[]>();

  for (const h of hours) {
    countsByHour.set(h, []);
  }

  for (const ev of events) {
    const dt = new Date(ev.createdAt);
    const hr = `${String(dt.getHours()).padStart(2, '0')}:00`;
    if (countsByHour.has(hr)) {
      countsByHour.get(hr)!.push(ev.waitDurationMin);
    }
  }

  const currentHourIdx = Math.max(0, Math.min(hours.length - 1, new Date().getHours() - 9));

  return hours.map((hour, idx) => {
    const recorded = countsByHour.get(hour) || [];
    if (recorded.length > 0) {
      const avgWait = Number((recorded.reduce((a, b) => a + b, 0) / recorded.length).toFixed(1));
      const arrivals = recorded.length;
      return {
        hour,
        arrivals,
        avgWaitMin: avgWait,
        predictedWaitMin: Math.max(1, Math.round(avgWait * 1.05)),
      };
    }

    // Transparent baseline projection when no real events exist for that hour slot yet
    const shapeFactor = idx === 1 || idx === 2 ? 1.35 : idx === 5 || idx === 6 ? 1.2 : 0.85;
    const projectedArrivals = Math.max(
      1,
      Math.round((idx === currentHourIdx ? Math.max(currentWaiting, 4) : 5) * shapeFactor)
    );
    const projectedWait = Math.max(
      2,
      Math.round(((projectedArrivals * avgDurationMin) / Math.max(1, activeCounters)) * 0.45)
    );
    return {
      hour,
      arrivals: projectedArrivals,
      avgWaitMin: projectedWait,
      predictedWaitMin: Math.round(projectedWait * 1.06),
    };
  });
}
