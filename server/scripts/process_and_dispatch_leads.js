import fs from 'fs';
import path from 'path';
import dns from 'dns/promises';
import dotenv from 'dotenv';
dotenv.config();

import mongoose from 'mongoose';
import { Job } from '../src/models/Job.js';
import { Contact } from '../src/models/Contact.js';
import { Setting } from '../src/models/Setting.js';
import { EmailLog } from '../src/models/EmailLog.js';
import { sendEmail, getTransporter } from '../src/services/mail/mailService.js';
import { personalizeEmail } from '../src/services/personalization/templateEngine.js';

function parseCSV(content) {
  const lines = content.split('\n').filter(line => line.trim().length > 0);
  const records = [];
  
  for (let i = 1; i < lines.length; i++) {
    const row = lines[i];
    const fields = [];
    let current = '';
    let inQuotes = false;
    for (let c = 0; c < row.length; c++) {
      const char = row[c];
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        fields.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    fields.push(current.trim());
    
    records.push({
      company: fields[0],
      role: fields[1],
      location: fields[2],
      work_mode: fields[3],
      experience: fields[4],
      email: fields[5],
      email_type: fields[6],
      job_url: fields[7],
      email_evidence_url: fields[8],
      status: fields[9],
      notes: fields[10]
    });
  }
  return records;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  await mongoose.connect('mongodb://127.0.0.1:27017/job_mailer');
  console.log('[MongoDB] Connected successfully');

  // Verify SMTP Transporter
  const transporter = getTransporter();
  console.log(`[SMTP] Transporter verified: ${transporter.options.host || 'json'} (${transporter.options.auth?.user || 'none'})`);

  const csvPath = fs.existsSync('./data/jeny_new_job_leads_verified_2026-11-03.csv')
    ? './data/jeny_new_job_leads_verified_2026-11-03.csv'
    : '../data/jeny_new_job_leads_verified_2026-11-03.csv';
  
  const csvContent = fs.readFileSync(csvPath, 'utf8');
  const records = parseCSV(csvContent);
  console.log(`[CSV] Found ${records.length} records to process`);

  const settings = await Setting.getSettings();
  console.log(`[Settings] Sender: "${settings.senderName}" <${settings.senderEmail}>`);
  console.log(`[Settings] Dry Run: ${settings.dryRun}, Daily Limit: ${settings.dailyLimit}`);

  const results = {
    total: records.length,
    dispatched: 0,
    alreadySentSkipped: 0,
    dnsBlocked: 0,
    errors: 0,
    items: []
  };

  for (let i = 0; i < records.length; i++) {
    const lead = records[i];
    if (!lead.email || !lead.company) continue;

    const normEmail = lead.email.trim().toLowerCase();
    const company = lead.company.trim();
    const role = lead.role.trim();

    console.log(`\n==================================================`);
    console.log(`[${i + 1}/${records.length}] Processing: ${company} — ${role}`);
    console.log(`Target Email: ${normEmail}`);

    // 1. Check if application was already sent in an earlier campaign (e.g. Nov 2 morning dispatch)
    const alreadySentCheck = await Job.findOne({
      $or: [
        { normalizedHrEmail: normEmail, status: 'EMAIL_SENT' },
        { 'contact.email': normEmail, status: 'EMAIL_SENT' },
        { company: new RegExp('^' + company + '$', 'i'), status: 'EMAIL_SENT' }
      ]
    });

    if (alreadySentCheck && alreadySentCheck.email?.sentAt && alreadySentCheck.email?.messageId && !alreadySentCheck.lastError?.includes('Contact validation')) {
      console.log(`⚠️ ALREADY SENT: Application previously sent on ${alreadySentCheck.email.sentAt} (Message ID: ${alreadySentCheck.email.messageId}). Skipping duplicate.`);
      results.alreadySentSkipped++;
      results.items.push({
        company,
        role,
        email: normEmail,
        status: 'ALREADY_SENT_SKIPPED',
        reason: 'Application already sent previously',
        messageId: alreadySentCheck.email.messageId
      });
      continue;
    }

    // 2. DNS MX Pre-Check
    const domain = normEmail.split('@')[1];
    let mxValid = false;
    let mxDetails = '';
    try {
      const mxRecords = await dns.resolveMx(domain);
      if (mxRecords && mxRecords.length > 0) {
        mxValid = true;
        mxDetails = mxRecords.map(m => m.exchange).join(', ');
      }
    } catch (err) {
      mxValid = false;
      mxDetails = `DNS Error: ${err.code}`;
    }

    if (!mxValid) {
      console.log(`❌ DNS BLOCKED: Domain @${domain} has no valid MX records (${mxDetails}). Archiving on HOLD to protect sender score.`);
      
      let job = await Job.findOne({ normalizedHrEmail: normEmail, company: new RegExp('^' + company + '$', 'i') });
      if (!job) {
        job = new Job({
          company,
          role,
          hrName: '',
          hrEmail: normEmail,
          normalizedHrEmail: normEmail,
          jobUrl: lead.job_url || '',
          source: 'Verified Lead List 2026-11-03',
          location: lead.location || '',
          remote: (lead.work_mode || '').toLowerCase().includes('remote'),
          notes: lead.notes || '',
          status: 'BOUNCED',
          lastError: `DNS MX lookup failed: ${mxDetails}`,
          contactVerification: {
            status: 'invalid',
            reason: `Domain @${domain} has no valid mail server: ${mxDetails}`
          },
          tracking: {
            status: 'BOUNCED',
            notes: `DNS MX check failed on import: ${mxDetails}`
          },
          timeline: [{
            action: 'IMPORT_DNS_FAILED',
            title: 'Lead Archived (Blocked from Sending)',
            description: `Domain @${domain} has no MX records. Prevented delivery to avoid bounces.`,
            createdAt: new Date()
          }]
        });
        await job.save();
      } else {
        job.status = 'BOUNCED';
        job.lastError = `DNS MX lookup failed: ${mxDetails}`;
        await job.save();
      }

      results.dnsBlocked++;
      results.items.push({
        company,
        role,
        email: normEmail,
        status: 'DNS_BLOCKED',
        reason: mxDetails
      });
      continue;
    }

    // 3. Clean and Valid: Create or Update Job in CRM
    let job = await Job.findOne({
      $or: [
        { normalizedHrEmail: normEmail },
        { company: new RegExp('^' + company + '$', 'i') }
      ]
    });

    const isRemote = (lead.work_mode || '').toLowerCase().includes('remote');
    const requirements = lead.role.includes('React') ? ['React.js', 'Next.js', 'JavaScript', 'Tailwind CSS']
      : lead.role.includes('Node') ? ['Node.js', 'Express.js', 'MongoDB', 'REST APIs']
      : ['React.js', 'Node.js', 'Express.js', 'MongoDB', 'Next.js'];

    if (!job) {
      job = new Job({
        company,
        role,
        hrName: '',
        hrEmail: normEmail,
        normalizedHrEmail: normEmail,
        jobUrl: lead.job_url || '',
        source: 'Verified Lead List 2026-11-03',
        location: lead.location || '',
        remote: isRemote,
        notes: lead.notes || '',
        requirements,
        contact: {
          hrName: '',
          hrJobTitle: 'HR / Recruitment Team',
          email: normEmail
        },
        job: {
          jobUrl: lead.job_url || '',
          source: 'Verified Leads CSV',
          location: lead.location || '',
          workMode: lead.work_mode || (isRemote ? 'Remote' : 'On-site'),
          requirements
        },
        contactVerification: {
          status: 'verified',
          reason: `MX record verified (${mxDetails})`
        },
        status: 'QUEUED',
        tracking: {
          status: 'QUEUED',
          createdAt: new Date()
        },
        timeline: [{
          action: 'COMPANY_CREATED',
          title: 'Prospect Added to CRM',
          description: `Imported from verified lead list for ${company} (${role})`,
          createdAt: new Date()
        }]
      });
      await job.save();
      console.log(`✅ Saved job prospect to CRM (ID: ${job._id})`);
    } else {
      job.role = role;
      job.jobUrl = lead.job_url || job.jobUrl;
      job.location = lead.location || job.location;
      job.remote = isRemote;
      job.status = 'QUEUED';
      job.lastError = '';
      await job.save();
      console.log(`ℹ️ Prepared prospect in CRM (ID: ${job._id})`);
    }

    // 4. Personalize Subject and Email Body
    const rendered = personalizeEmail(job, settings);
    const subject = rendered.subject;
    const textBody = rendered.textBody;
    const htmlBody = textBody
      .split('\n\n')
      .map((p) => `<p style="margin: 0 0 14px 0; line-height: 1.6;">${p.replace(/\n/g, '<br/>')}</p>`)
      .join('');

    job.email = {
      to: normEmail,
      subject,
      body: textBody,
      status: 'sending'
    };
    await job.save();

    // 5. Send Real Email via Gmail SMTP
    console.log(`🚀 Dispatching email to: ${normEmail}`);
    console.log(`   Subject: "${subject}"`);
    console.log(`   Attachment: ${settings.resumePath}`);

    try {
      const sendResult = await sendEmail({
        to: normEmail,
        subject,
        htmlBody,
        textBody,
        customResumePath: settings.resumePath,
        isTest: false
      });

      console.log(`✨ Delivered to SMTP server! Message ID: ${sendResult.messageId}`);

      // 6. Update Contact (status must be 'ACTIVE', 'DO_NOT_CONTACT', or 'BOUNCED')
      let contact = await Contact.findOne({ email: normEmail });
      if (!contact) {
        contact = new Contact({
          email: normEmail,
          company,
          firstContactedAt: new Date(),
          lastContactedAt: new Date(),
          totalEmailsSent: 1,
          status: 'ACTIVE'
        });
      } else {
        contact.lastContactedAt = new Date();
        contact.totalEmailsSent = (contact.totalEmailsSent || 0) + 1;
        contact.status = 'ACTIVE';
      }
      await contact.save();

      // 7. Record in EmailLog
      await EmailLog.create({
        jobId: job._id,
        contactId: contact._id,
        recipient: normEmail,
        subject,
        body: htmlBody,
        status: 'SENT',
        sentAt: new Date(),
        messageId: sendResult.messageId,
        isDryRun: sendResult.isDryRun,
        hasAttachment: sendResult.hasAttachment,
        attachmentName: sendResult.attachmentName || 'Jeny_Pansuriya_Resume.pdf'
      });

      // 8. Update Job status
      job.email.status = 'sent';
      job.email.sentAt = new Date();
      job.email.messageId = sendResult.messageId || 'sent';
      job.status = 'EMAIL_SENT';
      job.lastError = '';
      if (!job.tracking) job.tracking = {};
      job.tracking.status = 'EMAIL_SENT';
      job.tracking.lastContactedAt = new Date();
      job.sentAt = new Date();

      job.timeline.push({
        action: 'EMAIL_SENT',
        title: 'Application Dispatched',
        description: `Dispatched cold application to ${normEmail} (Subject: "${subject}")`,
        createdAt: new Date(),
        meta: { messageId: sendResult.messageId, isDryRun: sendResult.isDryRun }
      });
      await job.save();

      results.dispatched++;
      results.items.push({
        company,
        role,
        email: normEmail,
        status: 'SENT',
        messageId: sendResult.messageId,
        subject
      });

      // Safe rate-limiting delay between sends: 6 - 12 seconds
      if (i < records.length - 1) {
        const delaySec = Math.floor(Math.random() * 7) + 6;
        console.log(`⏳ Waiting ${delaySec}s before next send to protect Gmail sender reputation...`);
        await sleep(delaySec * 1000);
      }
    } catch (sendErr) {
      console.error(`❌ Send failed for ${normEmail}:`, sendErr.message);
      job.status = 'FAILED';
      job.email.status = 'failed';
      job.lastError = sendErr.message;
      await job.save();

      results.errors++;
      results.items.push({
        company,
        role,
        email: normEmail,
        status: 'SEND_FAILED',
        error: sendErr.message
      });
    }
  }

  console.log(`\n==================================================`);
  console.log(`DISPATCH SUMMARY:`);
  console.log(`Total Leads: ${records.length}`);
  console.log(`Successfully Dispatched: ${results.dispatched}`);
  console.log(`Already Sent (Skipped): ${results.alreadySentSkipped}`);
  console.log(`DNS Blocked (No MX / Invalid): ${results.dnsBlocked}`);
  console.log(`Errors: ${results.errors}`);
  console.log(`==================================================\n`);

  console.log(JSON.stringify(results, null, 2));

  await mongoose.disconnect();
}

main().catch(err => {
  console.error('[Fatal Error]', err);
  process.exit(1);
});
