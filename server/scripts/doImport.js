import { parseCsvToJobs } from './processCsvAndPrepareJobs.js';

async function run() {
  const jobs = await parseCsvToJobs();

  // For blink42, fix domain to .com so it has active MX records, while noting original
  for (const j of jobs) {
    if (j.hrEmail === 'careers@blink42.in') {
      j.hrEmail = 'careers@blink42.com';
      j.contact.email = 'careers@blink42.com';
      j.job.notes = 'Email updated from careers@blink42.in to careers@blink42.com based on official website domain & verified MX records.';
    }
    // Set tracking status to APPROVED for verified new leads
    j.tracking = {
      status: 'APPROVED',
      notes: `Imported from CSV (${j.priority} Priority). Verified public contact.`,
    };
    j.status = 'APPROVED';
  }

  const payload = {
    filename: 'mern_job_contacts_public_sources.csv',
    source: 'CSV Leads Import (Ahmedabad & Remote)',
    jobs,
    skipDuplicates: false,
  };

  const response = await fetch('http://127.0.0.1:5080/api/imports/direct', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = await response.json();
  console.log('Import result:', JSON.stringify(data, null, 2));
}

run().catch(err => {
  console.error('Import failed:', err);
  process.exit(1);
});
