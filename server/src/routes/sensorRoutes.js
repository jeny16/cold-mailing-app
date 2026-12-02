import express from 'express';
import { z } from 'zod';
import { SensorReading, SensorBatch } from '../models/Sensor.js';
import { safeEqual } from '../utils/security.js';
import { seedDemoBatches, clearDemoData, startDemoLive, stopDemoLive, demoLiveRunning } from '../services/sensorDemo.js';

/**
 * Device ingestion: authenticated with a dedicated device key (header X-Device-Key),
 * NOT the owner login, so the ESP32 can post without a browser session.
 * Fails closed if SENSOR_DEVICE_KEY isn't configured.
 */
export const sensorIngestRouter = express.Router();

const readingBody = z.object({
  temperatureC: z.coerce.number().min(-200).max(850),
  rpm: z.coerce.number().min(0).max(100000),
  deviceId: z.string().trim().max(60).optional(),
  batchId: z.string().trim().max(60).optional(),
  simulated: z.boolean().optional(),
});

sensorIngestRouter.post('/readings', async (req, res, next) => {
  try {
    const key = process.env.SENSOR_DEVICE_KEY;
    if (!key || key.length < 24) {
      return res.status(503).json({ success: false, error: 'SENSOR_DEVICE_KEY is not configured on the server' });
    }
    if (!safeEqual(req.get('x-device-key') || '', key)) {
      return res.status(401).json({ success: false, error: 'Invalid device key' });
    }
    const body = readingBody.parse(req.body);
    // The batch is controlled from the dashboard; a device-supplied batchId overrides it.
    const active = body.batchId ? null : await SensorBatch.findOne({ status: 'active' }).lean();
    const reading = await SensorReading.create({
      deviceId: body.deviceId || 'esp32-01',
      batchId: body.batchId || active?.batchId || null,
      temperatureC: body.temperatureC,
      rpm: body.rpm,
      source: body.simulated ? 'simulator' : 'device',
    });
    res.status(201).json({ success: true, id: reading._id, batchId: reading.batchId });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, error: err.errors.map((e) => `${e.path.join('.')}: ${e.message}`).join('; ') });
    }
    next(err);
  }
});

/** Dashboard APIs (owner session required – mounted after requireAuth). */
const router = express.Router();

const handle = (fn) => (req, res, next) => fn(req, res).catch((err) => {
  if (err instanceof z.ZodError) {
    return res.status(400).json({ success: false, error: err.errors.map((e) => `${e.path.join('.')}: ${e.message}`).join('; ') });
  }
  next(err);
});

function stats(rows) {
  if (!rows.length) return null;
  const t = rows.map((r) => r.temperatureC);
  const r = rows.map((x) => x.rpm);
  const avg = (a) => a.reduce((n, v) => n + v, 0) / a.length;
  return {
    samples: rows.length,
    tempMin: Math.min(...t), tempMax: Math.max(...t), tempAvg: avg(t),
    rpmMin: Math.min(...r), rpmMax: Math.max(...r), rpmAvg: avg(r),
    firstTs: rows[0].ts, lastTs: rows[rows.length - 1].ts,
  };
}

// Latest reading + recent series for the live monitor
router.get('/live', handle(async (req, res) => {
  const minutes = Math.min(Number(req.query.minutes) || 15, 240);
  const since = new Date(Date.now() - minutes * 60 * 1000);
  const [latest, series, activeBatch] = await Promise.all([
    SensorReading.findOne().sort({ ts: -1 }).lean(),
    SensorReading.find({ ts: { $gte: since } }).sort({ ts: 1 }).limit(2000).lean(),
    SensorBatch.findOne({ status: 'active' }).lean(),
  ]);
  res.json({
    success: true,
    now: new Date(),
    latest,
    series: series.map((r) => ({ ts: r.ts, temperatureC: r.temperatureC, rpm: r.rpm })),
    activeBatch,
    demoRunning: demoLiveRunning(),
  });
}));

router.get('/batches', handle(async (req, res) => {
  const batches = await SensorBatch.find().sort({ startedAt: -1 }).limit(100).lean();
  const agg = await SensorReading.aggregate([
    { $match: { batchId: { $in: batches.map((b) => b.batchId) } } },
    { $group: { _id: '$batchId', samples: { $sum: 1 }, tempAvg: { $avg: '$temperatureC' }, tempMax: { $max: '$temperatureC' }, rpmAvg: { $avg: '$rpm' } } },
  ]);
  const byId = Object.fromEntries(agg.map((a) => [a._id, a]));
  res.json({ success: true, batches: batches.map((b) => ({ ...b, summary: byId[b.batchId] || null })) });
}));

const startBody = z.object({
  batchId: z.string().trim().min(1).max(60).regex(/^[\w\-./ ]+$/, 'Use letters, numbers, - _ . / only'),
  name: z.string().trim().max(160).optional(),
});

// Starting a batch closes any batch that is still running (only one active at a time)
router.post('/batches', handle(async (req, res) => {
  const body = startBody.parse(req.body);
  if (await SensorBatch.exists({ batchId: body.batchId })) {
    return res.status(409).json({ success: false, error: `Batch "${body.batchId}" already exists` });
  }
  await SensorBatch.updateMany({ status: 'active' }, { status: 'completed', endedAt: new Date() });
  const batch = await SensorBatch.create({ batchId: body.batchId, name: body.name || '' });
  res.status(201).json({ success: true, batch });
}));

router.post('/batches/:batchId/stop', handle(async (req, res) => {
  const batch = await SensorBatch.findOneAndUpdate(
    { batchId: req.params.batchId, status: 'active' },
    { status: 'completed', endedAt: new Date() },
    { new: true }
  );
  if (!batch) return res.status(404).json({ success: false, error: 'No active batch with that ID' });
  res.json({ success: true, batch });
}));

router.get('/batches/:batchId', handle(async (req, res) => {
  const batch = await SensorBatch.findOne({ batchId: req.params.batchId }).lean();
  if (!batch) return res.status(404).json({ success: false, error: 'Batch not found' });
  const rows = await SensorReading.find({ batchId: batch.batchId }).sort({ ts: 1 }).lean();
  // Thin out very long batches for the chart; stats use every sample
  const step = Math.max(1, Math.ceil(rows.length / 600));
  res.json({
    success: true,
    batch,
    stats: stats(rows),
    simulated: rows.some((r) => r.source === 'simulator'),
    series: rows.filter((_, i) => i % step === 0).map((r) => ({ ts: r.ts, temperatureC: r.temperatureC, rpm: r.rpm })),
    rows: rows.length,
  });
}));

router.delete('/batches/:batchId', handle(async (req, res) => {
  const batch = await SensorBatch.findOneAndDelete({ batchId: req.params.batchId });
  if (!batch) return res.status(404).json({ success: false, error: 'Batch not found' });
  await SensorReading.deleteMany({ batchId: batch.batchId });
  res.json({ success: true });
}));

// ---- Demo / simulated data (always labelled SIMULATED) ----
router.post('/demo/seed', handle(async (req, res) => {
  res.json({ success: true, created: await seedDemoBatches() });
}));
router.post('/demo/live/start', handle(async (req, res) => {
  startDemoLive();
  res.json({ success: true, running: true });
}));
router.post('/demo/live/stop', handle(async (req, res) => {
  stopDemoLive();
  res.json({ success: true, running: false });
}));
router.delete('/demo', handle(async (req, res) => {
  stopDemoLive();
  res.json({ success: true, removed: await clearDemoData() });
}));

export default router;

