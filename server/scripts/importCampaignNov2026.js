import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { Job } from '../src/models/Job.js';
import { Contact } from '../src/models/Contact.js';
import { Import } from '../src/models/Import.js';
import { Setting } from '../src/models/Setting.js';
import { calculateJobFit } from '../src/services/scoring/fitScorer.js';
import { normalizeEmail, generateJobKey } from '../src/services/duplicate/duplicateDetector.js';

// Parse CSV with support for quoted values
function parseCSV(content) {
  const lines = content.split('\n').filter(l => l.trim().length > 0);
  const header = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    const tokens = [];
    let current = '';
    let inQuote = false;
    for (let c = 0; c < line.length; c++) {
      const char = line[c];
      if (char === '"') {
        inQuote = !inQuote;
      } else if (char === ',' && !inQuote) {
        tokens.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    tokens.push(current.trim());
    const row = {};
    header.forEach((h, idx) => {
      let val = tokens[idx] || '';
      val = val.replace(/^"|"$/g, '').trim();
      row[h] = val;
    });
    rows.push(row);
  }
  return rows;
}

// Generate tailored personalized email body for a role and company
function generateTailoredEmailBody({ hrName, company, role, requirements = [], settings, customOpening = null }) {
  const hrGreeting = hrName ? `Dear ${hrName},` : 'Dear Hiring Team,';
  const roleName = role || 'Full Stack / MERN Developer';
  const openingSentence = customOpening || `I came across your opening for ${roleName} at ${company} and would like to apply.`;

  return `${hrGreeting}

${openingSentence}

I have hands-on experience building and deploying web applications using React.js, Next.js, Node.js, Express.js and MongoDB.

My experience includes:
• Developing responsive applications using React.js and Next.js.
• Building REST APIs and backend services with Node.js and Express.
• Database design and integration using MongoDB.
• Working with Git, AWS, deployment workflows and production applications.
• Implementing real-time features and background jobs using Socket.IO, Redis and BullMQ.

I have worked on real-world projects involving e-commerce platforms, business applications and collaboration systems.

I would appreciate the opportunity to discuss how my skills could contribute to your engineering team.

Portfolio: ${settings.portfolioUrl || 'https://jenypansuriya.in'}
GitHub: ${settings.githubUrl || 'https://github.com/jeny16'}
Resume: Attached

Thank you for your time.

Regards,
${settings.senderName || 'Jeny Pansuriya'}
Full Stack Developer
Ahmedabad, Gujarat
${settings.senderPhone || '+91 8511998086'}
${settings.senderEmail || 'jenypansuriya2004@gmail.com'}`;
}

async function run() {
  console.log('Connecting to MongoDB...');
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/job_mailer');
  const db = mongoose.connection.db;

  const settings = await Setting.getSettings();
  console.log('Loaded settings for sender:', settings.senderName);

  // Retrieve current state from DB
  const existingContacts = await db.collection('contacts').find({}).toArray();
  const existingJobs = await db.collection('jobs').find({}).toArray();

  const bouncedEmails = new Set(existingContacts.filter(c => c.status === 'BOUNCED').map(c => (c.email || '').trim().toLowerCase()));
  const contactedEmails = new Map();
  existingContacts.forEach(c => {
    if (c.totalEmailsSent > 0 || c.lastContactedAt) {
      contactedEmails.set((c.email || '').trim().toLowerCase(), c);
    }
  });

  const existingJobByEmail = new Map();
  existingJobs.forEach(j => {
    const e = (j.normalizedHrEmail || j.hrEmail || '').trim().toLowerCase();
    if (e) existingJobByEmail.set(e, j);
  });

  const existingJobByKey = new Map();
  existingJobs.forEach(j => {
    if (j.normalizedJobKey) existingJobByKey.set(j.normalizedJobKey, j);
  });

  // Load files
  const dataDir = path.resolve(process.cwd(), '../data');
  const b1 = parseCSV(fs.readFileSync(path.join(dataDir, 'jeny_job_campaign_verified_batch_01.csv'), 'utf8'));
  const b2 = parseCSV(fs.readFileSync(path.join(dataDir, 'jeny_job_campaign_verified_batch_02.csv'), 'utf8'));
  const b3 = parseCSV(fs.readFileSync(path.join(dataDir, 'jeny_india_wide_job_campaign_50plus.csv'), 'utf8'));

  // Standardize raw leads
  const rawLeads = [];

  b1.forEach(r => {
    rawLeads.push({
      company: r.company,
      role: r.role,
      location: r.location,
      workMode: r.work_mode,
      experience: r.experience,
      jobUrl: r.job_url,
      email: r.email,
      source: r.source_type || 'Official company careers page',
      batch: 'Batch 01 (Ahmedabad/Verified)',
      notes: r.dedupe_note || '',
    });
  });

  b2.forEach(r => {
    rawLeads.push({
      company: r.company,
      role: r.role,
      location: r.location,
      workMode: r.work_mode,
      experience: r.experience,
      jobUrl: r.job_url,
      email: r.email,
      source: r.source_type || 'Official company careers page',
      batch: 'Batch 02 (Ahmedabad/Verified)',
      notes: r.dedupe_note || '',
    });
  });

  b3.forEach(r => {
    rawLeads.push({
      company: r.company,
      role: r.role,
      location: r.location,
      workMode: r.work_mode,
      experience: r.experience,
      salary: r.salary,
      jobUrl: r.job_url,
      email: r.published_email,
      source: r.application_channel || 'Company Career Portal',
      batch: 'India-Wide 50+ Campaign',
      notes: r.fit_note || '',
    });
  });

  // Include prompt Section 3 leads
  const promptLeads = [
    { company: 'TM Systems', role: 'Full Stack React + Node', location: 'Ahmedabad', experience: '2–3 years', email: 'jobs@tmspl.com', source: 'Official Careers Page', batch: 'Section 3 Prompt', notes: 'Asks for React, Node.js, Redis & background jobs' },
    { company: 'Blitz Infocom', role: 'Full-Stack Engineer', location: 'Ahmedabad', experience: '1-3 years', email: 'careers@blitzinfocom.com', source: 'Official Careers Page', batch: 'Section 3 Prompt', notes: 'Previously bounced domain' },
    { company: 'TriState Technology', role: 'MERN / Node / React', location: 'Ahmedabad', experience: '1–5 years', email: 'career@tristatetechnology.com', source: 'Official Careers Page', batch: 'Section 3 Prompt', notes: 'Prior applicant' },
    { company: 'SPIT', role: 'Full Stack', location: 'Ahmedabad', experience: '1–4 years', email: 'hr@spit-tech.com', source: 'Official Careers Page', batch: 'Section 3 Prompt', notes: 'Prior applicant' },
    { company: 'New Techies', role: 'React / Next.js', location: 'Ahmedabad', experience: '1+ year', email: 'newtechiesin@gmail.com', source: 'Official Careers Page', batch: 'Section 3 Prompt', notes: 'React/Next.js opening 1+ years' },
    { company: 'Zynorix Technologies', role: 'Full Stack', location: 'Ahmedabad', experience: '2–4 years', email: 'careers@zynorixtechnologies.in', source: 'Official Careers Page', batch: 'Section 3 Prompt', notes: 'Full stack 2-4 years' },
    { company: 'Shreeji Software', role: 'General developer applications', location: 'Ahmedabad', experience: '1-3 years', email: 'hr.shreejisoftware@gmail.com', source: 'Official Careers Page', batch: 'Section 3 Prompt', notes: 'General developer applications' },
  ];

  for (const pl of promptLeads) {
    if (!rawLeads.some(l => l.company.toLowerCase() === pl.company.toLowerCase() && (l.email || '').toLowerCase() === pl.email.toLowerCase())) {
      rawLeads.push(pl);
    }
  }

  // Create an Import record in DB
  const importRecord = await Import.create({
    filename: 'Campaign_Nov_2-8_2026.json',
    source: 'Verified Campaign (Batches 01, 02, India-wide 50+, Prompt Section 3)',
    totalRecords: rawLeads.length,
    status: 'PARTIAL',
  });

  console.log(`Created Import record ${importRecord._id} for ${rawLeads.length} leads.`);

  // Custom tailoring map for tomorrow's 16 email outreach targets
  const customTailoringMap = {
    'careers@levrez.com': {
      consolidatedRole: 'Full Stack / MERN Developer (React.js & Node.js)',
      customOpening: 'I came across your openings for Full Stack Developer (MERN Stack), Node.js Developer, and React.js Developer at Levrez Technologies and would like to apply.',
      techStack: 'React.js, Next.js, Node.js, Express.js, MongoDB',
      status: 'APPROVED',
    },
    'careers@zynorixtechnologies.in': {
      consolidatedRole: 'Full Stack Developer',
      customOpening: 'I came across your opening for Full Stack Developer at Zynorix Technologies and would like to apply.',
      techStack: 'React.js, Node.js, Express.js, MongoDB, REST APIs',
      status: 'APPROVED',
    },
    'newtechiesin@gmail.com': {
      consolidatedRole: 'React.js / Next.js Developer',
      customOpening: 'I came across your opening for React / Next.js Developer at New Techies and would like to apply.',
      techStack: 'React.js, Next.js, JavaScript, Tailwind/CSS, REST APIs',
      status: 'APPROVED',
    },
    'hr.shreejisoftware@gmail.com': {
      consolidatedRole: 'Full Stack Developer (MERN)',
      customOpening: 'I am writing to express my interest in developer opportunities at Shreeji Software as a Full Stack / MERN Developer.',
      techStack: 'React.js, Node.js, Express.js, MongoDB',
      status: 'APPROVED',
    },
    'contact@movya.com': {
      consolidatedRole: 'Full Stack / MERN Stack Developer',
      customOpening: 'I came across your openings for Full Stack and MERN Stack Developer at Movya and would like to apply.',
      techStack: 'React.js, Node.js, Express.js, MongoDB',
      status: 'REVIEW', // general contact
    },
    'hello@workforcenext.in': {
      consolidatedRole: 'Full-Stack Developer (React / Node.js)',
      customOpening: 'I came across your opening for Full-Stack Developer (React / Node.js) at Workforce Next and would like to apply.',
      techStack: 'React.js, Node.js, Express.js, REST APIs',
      status: 'REVIEW', // general contact
    },
    'careers@apnadatasystems.com': {
      consolidatedRole: 'Full Stack Engineer (React.js / Next.js & Node.js)',
      customOpening: 'I came across your openings for Frontend Developer (React / Next.js) and Software Engineer – Backend (Node.js) at Apna Data Systems and would like to apply.',
      techStack: 'React.js, Next.js, Node.js, Express.js, REST APIs',
      status: 'APPROVED',
    },
    'hr@siimatechnologies.com': {
      consolidatedRole: 'Full Stack Developer (MERN)',
      customOpening: 'I came across your opening for Full Stack Developer (MERN) at Anju Siima Technologies and would like to apply.',
      techStack: 'MongoDB, Express.js, React.js, Node.js',
      status: 'APPROVED',
    },
    'careers@spacehr.net': {
      consolidatedRole: 'MERN Stack Developer',
      customOpening: 'I came across your opening for MERN Stack Developer at Space HR and would like to apply.',
      techStack: 'React.js, Node.js, Express.js, MongoDB',
      status: 'APPROVED',
    },
    'careers@servicerobotco.com': {
      consolidatedRole: 'AI-Native Full-Stack Engineer',
      customOpening: 'I came across your opening for AI-Native Full-Stack Engineer at Service Robot Co. and would like to apply.',
      techStack: 'React.js, Next.js, Node.js, Redis, BullMQ, Modern APIs',
      status: 'APPROVED',
    },
    'braynixstudios@gmail.com': {
      consolidatedRole: 'Senior Full-Stack Engineer (Next.js & TypeScript)',
      customOpening: 'I came across your opening for Full-Stack Engineer (Next.js & TypeScript) at Braynix Studios and would like to apply.',
      techStack: 'Next.js, React.js, TypeScript, Node.js',
      status: 'APPROVED',
    },
    'info@infrapulsetech.com': {
      consolidatedRole: 'React / Next.js Developer',
      customOpening: 'I came across your opening for React / Next.js Developer at InfraPulse Technologies and would like to apply.',
      techStack: 'React.js, Next.js, JavaScript, Tailwind/CSS',
      status: 'APPROVED',
    },
    'careers@decipherconsultancy.in': {
      consolidatedRole: 'Full-Stack Developer (React / Node / MongoDB)',
      customOpening: 'I came across your opening for Full-Stack Developer (React / Node / MongoDB) at Decipher Consultancy and would like to apply.',
      techStack: 'React.js, Node.js, Express.js, MongoDB',
      status: 'APPROVED',
    },
    'careers@gyansuite.in': {
      consolidatedRole: 'Frontend Developer (React / Web)',
      customOpening: 'I came across your opening for Frontend Developer at Gyan Suite and would like to apply.',
      techStack: 'React.js, JavaScript, Responsive UI, REST APIs',
      status: 'APPROVED',
    },
    'shakir.mallick@appriffy.com': {
      consolidatedRole: 'MERN Stack Developer',
      customOpening: 'I came across your opening for MERN Stack Developer at Appriffy and would like to apply.',
      techStack: 'MongoDB, Express.js, React.js, Node.js',
      status: 'APPROVED',
    },
    'careers@krenx.in': {
      consolidatedRole: 'Full Stack Developer',
      customOpening: 'I came across your opening for Full Stack Developer at Krenx Technologies and would like to apply.',
      techStack: 'React.js, Node.js, JavaScript, MongoDB',
      status: 'APPROVED',
    },
  };

  let newJobsCount = 0;
  let portalJobsCount = 0;
  let skippedDuplicatesCount = 0;
  let bouncedCount = 0;
  let approvedEmailCount = 0;

  const seenInThisRun = new Set();

  for (const item of rawLeads) {
    const rawEmail = (item.email || '').trim().toLowerCase();
    const company = item.company.trim();
    const role = item.role.trim();
    const normKey = generateJobKey(company, role, item.jobUrl);

    // Case 1: Blitz Infocom (Bounced)
    if (bouncedEmails.has(rawEmail) || rawEmail === 'careers@blitzinfocom.com') {
      bouncedCount++;
      const existing = existingJobByKey.get(normKey);
      if (!existing) {
        await Job.create({
          company,
          role,
          hrEmail: rawEmail,
          normalizedHrEmail: rawEmail,
          location: item.location || 'Ahmedabad',
          jobUrl: item.jobUrl || '',
          source: item.source,
          status: 'BOUNCED',
          emailStatus: 'BOUNCED',
          applicationStatus: 'NOT_APPLICABLE',
          contactVerification: {
            status: 'BOUNCED',
            reason: 'Email domain previously failed deliverability / bounced. Sending blocked to protect sender reputation.',
          },
          isDuplicate: false,
          notes: item.notes || 'Previously bounced email',
          importId: importRecord._id,
        });
      }
      continue;
    }

    // Case 2: Previously Contacted (TriState, SPIT, TM Systems, Tizora, NetFillip, Webs Optimization, Bintrix Tech)
    if (contactedEmails.has(rawEmail)) {
      skippedDuplicatesCount++;
      const pastContact = contactedEmails.get(rawEmail);
      const existing = existingJobByKey.get(normKey);
      if (!existing) {
        await Job.create({
          company,
          role,
          hrEmail: rawEmail,
          normalizedHrEmail: rawEmail,
          location: item.location || 'Ahmedabad',
          jobUrl: item.jobUrl || '',
          source: item.source,
          status: 'SKIPPED',
          emailStatus: 'NOT_APPLICABLE',
          applicationStatus: 'APPLIED_VIA_EMAIL',
          isDuplicate: true,
          duplicateReason: `Previously contacted on ${pastContact.lastContactedAt ? new Date(pastContact.lastContactedAt).toLocaleDateString() : 'earlier campaign'} (${pastContact.totalEmailsSent || 1} emails sent). Excluded to avoid duplicate outreach.`,
          contactVerification: {
            status: 'VERIFIED',
            reason: 'Active company contact already reached in previous campaign.',
          },
          notes: item.notes,
          importId: importRecord._id,
        });
      }
      continue;
    }

    // Case 3: Ready for Email Outreach (16 targets)
    if (rawEmail && customTailoringMap[rawEmail]) {
      if (seenInThisRun.has(rawEmail)) {
        // Consolidated duplicate email within same batch (e.g. 2nd or 3rd role for Levrez)
        skippedDuplicatesCount++;
        continue;
      }
      seenInThisRun.add(rawEmail);

      const tailoring = customTailoringMap[rawEmail];
      const finalRole = tailoring.consolidatedRole || role;
      const initialStatus = tailoring.status; // 'APPROVED' or 'REVIEW'

      const emailSubject = `Application for ${finalRole} – ${company}`;
      const emailBody = generateTailoredEmailBody({
        company,
        role: finalRole,
        settings,
        customOpening: tailoring.customOpening,
      });

      const fitScoreObj = calculateJobFit({
        company,
        role: finalRole,
        location: item.location,
        remote: (item.workMode || '').toLowerCase().includes('remote'),
        requirements: tailoring.techStack.split(',').map(s => s.trim()),
      });

      // Check if job already exists by key or email
      let jobDoc = existingJobByEmail.get(rawEmail);
      if (!jobDoc) {
        jobDoc = await Job.create({
          company,
          role: finalRole,
          hrEmail: rawEmail,
          normalizedHrEmail: rawEmail,
          jobUrl: item.jobUrl || '',
          normalizedJobKey: normKey,
          location: item.location || 'Ahmedabad',
          remote: (item.workMode || '').toLowerCase().includes('remote'),
          source: item.source,
          techStack: tailoring.techStack,
          requirements: tailoring.techStack.split(',').map(s => s.trim()),
          status: initialStatus,
          emailStatus: 'DRAFT',
          applicationStatus: 'NOT_APPLIED',
          applicationChannel: 'EMAIL',
          contactVerification: {
            status: 'VERIFIED',
            reason: initialStatus === 'APPROVED' ? 'Verified published HR / careers email address' : 'General published contact; review suggested before live dispatch',
          },
          email: {
            to: rawEmail,
            subject: emailSubject,
            body: emailBody,
            status: 'not_sent',
          },
          contact: {
            email: rawEmail,
            hrJobTitle: 'Recruitment / HR Team',
          },
          job: {
            jobUrl: item.jobUrl || '',
            source: item.source,
            location: item.location || '',
            workMode: item.workMode || '',
            experienceRequired: item.experience || '',
            techStack: tailoring.techStack,
          },
          jobFitScore: fitScoreObj.score || 85,
          jobFitReasons: fitScoreObj.reasons || ['Strong stack match (React/Node/MERN)', 'Location match'],
          importId: importRecord._id,
          notes: item.notes || `Prepared for November 2–8 Campaign (${item.batch})`,
        });
        newJobsCount++;
        if (initialStatus === 'APPROVED') approvedEmailCount++;
      } else {
        // Update existing draft if not yet sent
        if (jobDoc.status !== 'EMAIL_SENT' && jobDoc.status !== 'SENT') {
          await Job.updateOne(
            { _id: jobDoc._id },
            {
              $set: {
                role: finalRole,
                status: initialStatus,
                'email.subject': emailSubject,
                'email.body': emailBody,
                notes: `Updated for November 2–8 Campaign (${item.batch})`,
              },
            }
          );
        }
      }
      continue;
    }

    // Case 4: Career Portal Roles (No email, direct web link / Wellfound / Cutshort)
    if (!rawEmail) {
      const existing = existingJobByKey.get(normKey);
      if (!existing && !seenInThisRun.has(normKey)) {
        seenInThisRun.add(normKey);

        const fitScoreObj = calculateJobFit({
          company,
          role,
          location: item.location,
          remote: (item.workMode || '').toLowerCase().includes('remote'),
          requirements: ['React.js', 'Node.js', 'Next.js'],
        });

        await Job.create({
          company,
          role,
          hrEmail: '',
          normalizedHrEmail: '',
          jobUrl: item.jobUrl || '',
          normalizedJobKey: normKey,
          location: item.location || 'India',
          remote: (item.workMode || '').toLowerCase().includes('remote'),
          source: item.source,
          techStack: 'React.js, Node.js, Express.js, MongoDB, Next.js',
          status: 'NEW',
          emailStatus: 'NOT_APPLICABLE',
          applicationStatus: 'NOT_APPLIED',
          applicationChannel: 'CAREER_PORTAL',
          contactVerification: {
            status: 'NO_PUBLIC_EMAIL_USE_APPLICATION_PAGE',
            reason: 'Official application portal / career form link provided. No public direct email exposed.',
          },
          job: {
            jobUrl: item.jobUrl || '',
            source: item.source,
            location: item.location || '',
            workMode: item.workMode || '',
            experienceRequired: item.experience || '',
            techStack: 'React.js, Node.js, Express.js, Next.js',
          },
          jobFitScore: fitScoreObj.score || 80,
          jobFitReasons: fitScoreObj.reasons || ['Stack match', 'Active vacancy listing'],
          importId: importRecord._id,
          notes: `${item.notes || ''} [Salary: ${item.salary || 'Not Disclosed'} | ${item.batch}]`,
        });
        portalJobsCount++;
      }
      continue;
    }
  }

  // Update import status
  await Import.updateOne(
    { _id: importRecord._id },
    {
      $set: {
        status: 'SUCCESS',
        validRecords: newJobsCount + portalJobsCount,
        newRecords: newJobsCount + portalJobsCount,
        duplicateRecords: skippedDuplicatesCount,
      },
    }
  );

  console.log('\n================ CAMPAIGN IMPORT REPORT ================');
  console.log(`Total Leads Processed: ${rawLeads.length}`);
  console.log(`Direct Email Outreach Jobs Created/Updated: ${newJobsCount}`);
  console.log(`  - Approved & Ready for Tomorrow's Queue: ${approvedEmailCount}`);
  console.log(`  - Under Review (General info@ / contact@): ${newJobsCount - approvedEmailCount}`);
  console.log(`Career Portal Jobs Ingested (For Wednesday Drive): ${portalJobsCount}`);
  console.log(`Duplicates / Previously Contacted Excluded: ${skippedDuplicatesCount}`);
  console.log(`Bounced Addresses Blocked: ${bouncedCount}`);
  console.log('========================================================\n');

  await mongoose.disconnect();
  process.exit(0);
}

run().catch(err => {
  console.error('Campaign import failed:', err);
  process.exit(1);
});
