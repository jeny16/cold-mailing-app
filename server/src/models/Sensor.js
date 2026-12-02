import mongoose from 'mongoose';

/** One sensor sample (PT100 via MAX31865 + RPM pulse input) posted by the ESP32. */
const readingSchema = new mongoose.Schema(
  {
    deviceId: { type: String, default: 'esp32-01', index: true },
    batchId: { type: String, default: null, index: true },
    temperatureC: { type: Number, required: true },
    rpm: { type: Number, required: true, min: 0 },
    // 'device' = real hardware, 'simulator' = scripts/sim-sensor.js. Never mixed up in the UI.
    source: { type: String, enum: ['device', 'simulator'], default: 'device' },
    // Server clock (the ESP32 has no RTC)
    ts: { type: Date, default: Date.now, index: true },
  },
  { versionKey: false }
);
readingSchema.index({ batchId: 1, ts: 1 });

const batchSchema = new mongoose.Schema(
  {
    batchId: { type: String, required: true, unique: true, trim: true, maxlength: 60 },
    name: { type: String, trim: true, default: '', maxlength: 160 },
    status: { type: String, enum: ['active', 'completed'], default: 'active', index: true },
    startedAt: { type: Date, default: Date.now },
    endedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const SensorReading = mongoose.model('SensorReading', readingSchema);
export const SensorBatch = mongoose.model('SensorBatch', batchSchema);

