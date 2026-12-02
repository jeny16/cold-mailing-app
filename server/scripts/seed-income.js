/**
 * Loads the income entries the user supplied on 2026-11-19. Idempotent (sourceKey), safe to re-run.
 * Dates: dd/mm/yyyy as written. Rows with no date stay undated; "24 May" has no year, so it is kept as a note.
 */
import dotenv from 'dotenv';
import path from 'path';
import mongoose from 'mongoose';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
const { IncomeEntry } = await import('../src/models/IncomeEntry.js');

const E = 'Empire';
const rows = [
  // Project payment list
  { project: 'Empire Enviro Site', client: E, amount: 10000 },
  { project: 'Wellny Changes', amount: 7000 },
  { project: 'BarberVerse', amount: 7000 },
  { project: 'TheWaterEngineer', amount: 10000 },
  { project: 'Empire ERP', client: E, amount: 23000 },
  { project: 'Empire CRM', client: E, amount: 7500, receivedAt: '2026-04-08' },
  { project: 'Damodarr', amount: 6500, dateNote: '24 May (year not given)' },
  { project: 'Empire - Client and Vendor Transactions', client: E, amount: 2000 },
  { project: 'Empire Dashboard, WhatsApp API, Other Changes', client: E, amount: 5500, receivedAt: '2025-07-01' },
  // Dated payments
  { project: 'Himshail', amount: 10000, receivedAt: '2026-09-06' },
  { project: 'Empire Changes', client: E, amount: 3500, receivedAt: '2026-09-20' },
  { project: 'BarberVerse Backend', amount: 10000, receivedAt: '2026-10-02' },
  { project: 'Himshail', amount: 7000, receivedAt: '2026-10-25' },
  { project: 'BarberVerse', amount: 7000, receivedAt: '2026-10-25' },
  { project: 'BarberVerse', amount: 10000, receivedAt: '2026-11-18' },
];

await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/job_mailer');
let added = 0;
for (const [i, r] of rows.entries()) {
  const sourceKey = `seed-2026-11-19:${i + 1}`;
  const res = await IncomeEntry.updateOne(
    { sourceKey },
    { $setOnInsert: { ...r, receivedAt: r.receivedAt ? new Date(r.receivedAt) : null, sourceKey } },
    { upsert: true }
  );
  if (res.upsertedCount) added++;
}
const all = await IncomeEntry.find().lean();
console.log(`Added ${added} entries. Total entries: ${all.length}, total ₹${all.reduce((n, e) => n + e.amount, 0)}`);
await mongoose.disconnect();

