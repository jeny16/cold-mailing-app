/**
 * Adds researched recruiter emails to EXISTING jobs (matched by company + role).
 * Safe by design:
 *  - only touches jobs with status NEW and no email yet
 *  - follows the app's own duplicate rules (email already used / contacted / bounced => skipped)
 *  - runs format + MX validation; invalid domains are skipped
 *  - moves jobs to REVIEW with contactVerification = unverified, so nothing can be sent until you approve it
 *
 * Usage: node scripts/apply-researched-emails.js <csv> [--apply]
 */
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const { Job } = await import('../src/models/Job.js');
const { Contact } = await import('../src/models/Contact.js');
const { validateEmailAddress } = await import('../src/utils/emailValidator.js');
const { normalizeEmail } = await import('../src/services/duplicate/duplicateDetector.js');

const file = process.argv[2];
const APPLY = process.argv.includes('--apply');

function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((x) => x.trim())) rows.push(row);
      row = [];
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows;
  const keys = head.map((h) => h.replace(/^\uFEFF/, '').trim());
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] || '').trim()])));
}

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/job_mailer');
const rows = parseCsv(fs.readFileSync(file, 'utf8')).filter((r) => r.email);
const report = [];

for (const r of rows) {
  const email = normalizeEmail(r.email);
  const tag = `${r.company} — ${r.role_from_uploaded_list}`;

  const candidates = await Job.find({
    company: new RegExp('^' + esc(r.company.split(' ')[0]), 'i'),
    status: 'NEW',
    $or: [{ hrEmail: '' }, { hrEmail: { $exists: false } }, { hrEmail: null }],
  });
  const job = candidates.find(
    (j) => norm(j.company).startsWith(norm(r.company).slice(0, 8)) && norm(j.role) === norm(r.role_from_uploaded_list)
  );
  if (!job) { report.push({ tag, email, result: 'SKIP: no matching NEW job without email' }); continue; }

  const v = await validateEmailAddress(email, { checkMx: true });
  if (!v.valid) { report.push({ tag, email, result: `SKIP: invalid (${v.reason})` }); continue; }

  const contact = await Contact.findOne({ email });
  if (contact?.status === 'BOUNCED') { report.push({ tag, email, result: 'SKIP: previously bounced' }); continue; }
  if (contact?.totalEmailsSent > 0) { report.push({ tag, email, result: `SKIP: already emailed ${contact.totalEmailsSent}x` }); continue; }
  const clash = await Job.findOne({ normalizedHrEmail: email, _id: { $ne: job._id } });
  if (clash) { report.push({ tag, email, result: `SKIP: email already on "${clash.company} — ${clash.role}" (${clash.status})` }); continue; }

  const general = /general|business|not hr|not explicitly|confirm|example|individual/i.test(r.contact_status + ' ' + r.notes);
  const note = `[Researched email] ${r.contact_status}${r.source_url ? ` · ${r.source_url}` : ''}${r.notes ? ` · ${r.notes}` : ''}`;

  if (APPLY) {
    job.hrEmail = email;
    job.normalizedHrEmail = email;
    job.contact = { ...(job.contact?.toObject?.() || {}), email };
    job.email = { ...(job.email?.toObject?.() || {}), to: email };
    job.contactVerification = {
      status: 'unverified',
      reason: general ? 'General/non-HR contact: confirm before sending' : 'Publicly listed, mailbox not verified',
    };
    job.notes = [job.notes, note].filter(Boolean).join('\n');
    job.status = 'REVIEW';
    job.tracking = { ...(job.tracking?.toObject?.() || {}), status: 'REVIEW' };
    await job.save();
    const c = contact || new Contact({ email, company: job.company });
    if (!c.company) c.company = job.company;
    c.jobs = c.jobs || [];
    if (!c.jobs.some((id) => id.toString() === job._id.toString())) c.jobs.push(job._id);
    await c.save();
  }
  report.push({ tag, email, result: (APPLY ? 'ADDED' : 'WOULD ADD') + (general ? '  ⚠ general/non-HR contact' : '') + (v.mxDetails ? '' : '') });
}

for (const x of report) console.log(`${x.result.padEnd(48)} ${x.tag}  <${x.email}>`);
const added = report.filter((x) => /ADD/.test(x.result)).length;
console.log(`\n${APPLY ? 'Applied' : 'Dry run'}: ${added} to add, ${report.length - added} skipped (of ${rows.length} rows with emails)`);
await mongoose.disconnect();
