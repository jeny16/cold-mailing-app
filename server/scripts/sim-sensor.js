/**
 * Posts SIMULATED readings to the POC endpoint so you can test the dashboard without hardware.
 * Readings are flagged simulated:true and the UI labels them. Stop with Ctrl+C.
 *
 * Usage: node scripts/sim-sensor.js [intervalSeconds=2] [baseUrl=http://127.0.0.1:5080]
 */
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const every = Number(process.argv[2]) || 2;
const base = process.argv[3] || `http://127.0.0.1:${process.env.PORT || 5080}`;
const key = process.env.SENSOR_DEVICE_KEY;
if (!key) {
  console.error('SENSOR_DEVICE_KEY missing in .env');
  process.exit(1);
}

let t = 25;
let tick = 0;
setInterval(async () => {
  tick++;
  t += (80 - t) * 0.02 + (Math.random() - 0.5) * 0.4; // slow heat-up towards 80 °C
  const rpm = 120 + Math.sin(tick / 8) * 15 + (Math.random() - 0.5) * 4;
  try {
    const res = await fetch(`${base}/api/poc-sensor/readings`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-device-key': key },
      body: JSON.stringify({ temperatureC: +t.toFixed(2), rpm: Math.round(rpm), deviceId: 'simulator', simulated: true }),
    });
    console.log(res.status, +t.toFixed(2), Math.round(rpm));
  } catch (e) {
    console.error('post failed:', e.message);
  }
}, every * 1000);

