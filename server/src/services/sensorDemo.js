import { SensorReading, SensorBatch } from '../models/Sensor.js';

/**
 * DEMO / SIMULATED data for the POC page. Everything created here is tagged source:'simulator'
 * and batches are prefixed "DEMO-", so it is always labelled in the UI and can be wiped in one click.
 */
const rand = (a, b) => a + Math.random() * (b - a);

function profile(minutes, peak, rpmBase) {
  // heat-up -> plateau -> cool-down, with sensor-like noise
  const n = Math.round((minutes * 60) / 10);
  const out = [];
  for (let i = 0; i < n; i++) {
    const p = i / n;
    const ramp = p < 0.35 ? p / 0.35 : p < 0.8 ? 1 : 1 - (p - 0.8) / 0.2 * 0.6;
    const temperatureC = 24 + (peak - 24) * ramp + rand(-0.35, 0.35);
    const rpm = Math.max(0, rpmBase * (p < 0.05 ? p / 0.05 : 1) + Math.sin(i / 12) * 6 + rand(-3, 3));
    out.push({ temperatureC: +temperatureC.toFixed(2), rpm: Math.round(rpm) });
  }
  return out;
}

export async function seedDemoBatches() {
  const defs = [
    { batchId: 'DEMO-001', name: 'Demo batch (simulated) – low temp mix', daysAgo: 3, minutes: 70, peak: 72, rpm: 110 },
    { batchId: 'DEMO-002', name: 'Demo batch (simulated) – standard run', daysAgo: 1, minutes: 85, peak: 84, rpm: 125 },
    { batchId: 'DEMO-003', name: 'Demo batch (simulated) – high speed', daysAgo: 0, minutes: 55, peak: 78, rpm: 160 },
  ];
  const created = [];
  for (const d of defs) {
    if (await SensorBatch.exists({ batchId: d.batchId })) continue;
    // Ends at least 2h before "now" so it never overlaps a live session
    const end = Date.now() - (d.daysAgo * 24 + 2) * 3600 * 1000;
    const start = end - d.minutes * 60 * 1000;
    const rows = profile(d.minutes, d.peak, d.rpm).map((r, i) => ({
      ...r, deviceId: 'simulator', batchId: d.batchId, source: 'simulator', ts: new Date(start + i * 10000),
    }));
    await SensorBatch.create({ batchId: d.batchId, name: d.name, status: 'completed', startedAt: new Date(start), endedAt: new Date(end) });
    await SensorReading.insertMany(rows);
    created.push({ batchId: d.batchId, samples: rows.length });
  }
  return created;
}

export async function clearDemoData() {
  const r = await SensorReading.deleteMany({ source: 'simulator' });
  const b = await SensorBatch.deleteMany({ batchId: /^DEMO-/ });
  return { readings: r.deletedCount, batches: b.deletedCount };
}

// ---- Live simulator running inside the server (toggle from the UI) ----
const live = { timer: null, stopAt: 0, t: 25, tick: 0 };
export const demoLiveRunning = () => !!live.timer;

export function startDemoLive(maxMinutes = 30) {
  if (live.timer) return;
  live.t = 25; live.tick = 0; live.stopAt = Date.now() + maxMinutes * 60 * 1000;
  live.timer = setInterval(async () => {
    if (Date.now() > live.stopAt) return stopDemoLive();
    live.tick++;
    live.t += (80 - live.t) * 0.02 + rand(-0.2, 0.2);
    const rpm = 120 + Math.sin(live.tick / 8) * 15 + rand(-2, 2);
    try {
      const active = await SensorBatch.findOne({ status: 'active' }).lean();
      await SensorReading.create({
        deviceId: 'simulator', batchId: active?.batchId || null, source: 'simulator',
        temperatureC: +live.t.toFixed(2), rpm: Math.round(rpm),
      });
    } catch { /* ignore a failed tick */ }
  }, 2000);
  live.timer.unref?.();
}

export function stopDemoLive() {
  if (live.timer) clearInterval(live.timer);
  live.timer = null;
}

