import mongoose from 'mongoose';
import { Job } from '../src/models/Job.js';
import { Setting } from '../src/models/Setting.js';
import {
  detectRoleVariant,
  getRoleSpecificTechnicalParagraph,
  getPersonalizationReason,
  buildTemplateContext,
  generateLinkedInMessage,
} from '../src/services/personalization/templateEngine.js';

async function run() {
  console.log('Connecting to MongoDB...');
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/job_mailer');
  const db = mongoose.connection.db;

  // 1. Update Settings in MongoDB
  const newBodyTemplate = `Dear {{hrNameOrHiringTeam}},

I came across the {{role}} opening at {{company}} and would like to be considered.

I'm a Full Stack Developer with hands-on experience building and deploying web applications using React.js, Next.js, Node.js, Express.js and MongoDB.

{{technicalParagraph}}

My portfolio: {{portfolioUrl}}
GitHub: {{githubUrl}}

I've attached my resume for your consideration. Would you be available to discuss the opportunity?

Thank you for your time.

Regards,
{{senderName}}
Full Stack Developer
{{senderPhone}}
{{senderEmail}}`;

  const newFollowUpTemplate = `Dear {{hrNameOrHiringTeam}},

I wanted to follow up on my application for the {{role}} position at {{company}}.

I'm still interested in the opportunity and would appreciate any update regarding my application or the next steps in the hiring process.

Please let me know if you need any additional information.

Thank you for your time.

Regards,
{{senderName}}`;

  const newLinkedInTemplate = `Hi {{hrNameOrHiringTeam}},

I came across the {{role}} opening at {{company}} and I'm interested in applying.

I'm a Full Stack Developer experienced with React.js, Next.js, Node.js, Express.js and MongoDB. I've also worked on application deployment, REST APIs and real-time features.

Here is my portfolio: {{portfolioUrl}}

Could you please let me know if the position is still open and whether I can share my resume?

Thanks!
{{senderName}}`;

  await db.collection('settings').updateOne(
    { key: 'global_settings' },
    {
      $set: {
        emailBodyTemplate: newBodyTemplate,
        followUpBodyTemplate: newFollowUpTemplate,
        linkedinMessageTemplate: newLinkedInTemplate,
        updatedAt: new Date(),
      },
    }
  );
  console.log('Updated active settings document in MongoDB.');

  const settings = await Setting.getSettings();

  // 2. Schedule for 9:00 AM IST tomorrow (2026-11-02T09:00:00+05:30)
  const scheduledTime = new Date('2026-11-02T09:00:00+05:30');
  console.log(`Target schedule time: ${scheduledTime.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} (IST) [${scheduledTime.toISOString()}]`);

  // 3. Find all direct email outreach jobs
  const jobsToSchedule = await Job.find({
    status: { $in: ['APPROVED', 'REVIEW'] },
    hrEmail: { $ne: '' },
  });

  console.log(`Found ${jobsToSchedule.length} email outreach jobs to update and schedule.`);

  for (const job of jobsToSchedule) {
    const variant = detectRoleVariant(job.role, job.techStack, job.requirements);
    const techPara = getRoleSpecificTechnicalParagraph(variant);
    const reason = getPersonalizationReason(job.role, job.company, variant);

    const hrGreeting = (job.contact?.hrName || job.hrName) ? `Dear ${job.contact?.hrName || job.hrName},` : 'Dear Hiring Team,';

    // Tailored email body (90-130 words with evidence and direct CTA)
    const emailBody = `${hrGreeting}

I came across the ${job.role} opening at ${job.company} and would like to be considered.

I'm a Full Stack Developer with hands-on experience building and deploying web applications using React.js, Next.js, Node.js, Express.js and MongoDB.

${techPara}

My portfolio: ${settings.portfolioUrl || 'https://jenypansuriya.in'}
GitHub: ${settings.githubUrl || 'https://github.com/jeny16'}

I've attached my resume for your consideration. Would you be available to discuss the opportunity?

Thank you for your time.

Regards,
${settings.senderName || 'Jeny Pansuriya'}
Full Stack Developer
${settings.senderPhone || '+91 8511998086'}
${settings.senderEmail || 'jenypansuriya2004@gmail.com'}`;

    const emailSubject = `Application for ${job.role} – ${job.company}`;
    const linkedInMsg = generateLinkedInMessage(job, settings, { type: 'inmail' });

    job.scheduledAt = scheduledTime;
    job.personalizationReason = reason;
    job.email = {
      to: job.hrEmail,
      subject: emailSubject,
      body: emailBody,
      status: 'not_sent',
    };
    job.linkedin = {
      profileUrl: job.linkedin?.profileUrl || '',
      message: linkedInMsg,
      status: job.linkedin?.status || 'not_contacted',
    };
    job.emailStatus = 'DRAFT';

    // Add activity log to timeline
    job.timeline.push({
      action: 'SCHEDULED',
      title: 'Scheduled for 9:00 AM IST (Monday, Nov 2, 2026)',
      description: `Target delivery: ${scheduledTime.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}. Role variant: ${variant}. Match reason: ${reason}`,
      createdAt: new Date(),
      meta: { scheduledAt: scheduledTime, variant, reason },
    });

    await job.save();
    console.log(`[Scheduled] ${job.company} | ${job.role} -> ${job.hrEmail} (${variant})`);
  }

  console.log('\nAll emails successfully updated and scheduled for 9:00 AM IST tomorrow!');
  await mongoose.disconnect();
  process.exit(0);
}

run().catch((err) => {
  console.error('Scheduling failed:', err);
  process.exit(1);
});
