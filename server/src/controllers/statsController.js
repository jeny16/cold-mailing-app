import { Job } from '../models/Job.js';
import { Contact } from '../models/Contact.js';
import { EmailLog } from '../models/EmailLog.js';
import { Import } from '../models/Import.js';
import { queueManager } from '../services/queue/queueService.js';
import { Setting } from '../models/Setting.js';

export async function getStats(req, res) {
  try {
    const sentLogs = await EmailLog.find({ status: 'SENT' }).select('jobId');
    const sentJobIds = [...new Set(sentLogs.map((log) => String(log.jobId)))];
    const companySentJobs = sentJobIds.length
      ? await Job.find({ _id: { $in: sentJobIds } }).select('company')
      : [];
    const sentCounts = new Map();
    for (const job of companySentJobs) {
      const company = (job.company || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      if (!company) continue;
      const count = sentLogs.filter((log) => String(log.jobId) === String(job._id)).length;
      sentCounts.set(company, (sentCounts.get(company) || 0) + count);
    }
    const suppressedCompanies = [...sentCounts].filter(([, count]) => count >= 3).map(([company]) => company);
    const dashboardFilter = { $and: [{ status: { $ne: 'SKIPPED' } }] };
    if (suppressedCompanies.length) {
      dashboardFilter.$and.push({ $nor: suppressedCompanies.map((company) => ({ company: new RegExp(`^${company.replace(/[.*+?^${}()|[\\]\\]/g, '\\\\$&').replace(/\\s+/g, '[^a-z0-9]+')}$`, 'i') })) });
    }
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);

    const [
      totalJobs,
      newJobs,
      reviewJobs,
      approvedJobs,
      queuedJobs,
      sendingJobs,
      sentJobs,
      failedJobs,
      skippedJobs,
      bouncedJobs,
      totalContacts,
      totalImports,

      // CRM specific metrics
      followupsDue,
      whatsappPending,
      emailsPending,
      applicationsSent,
      replies,
      interviews,
      followupsScheduled,
      noRequirement,
    ] = await Promise.all([
      Job.countDocuments(dashboardFilter),
      Job.countDocuments({ ...dashboardFilter, status: { $in: ['NEW', 'RESEARCHED'] } }),
      Job.countDocuments({ ...dashboardFilter, status: 'REVIEW' }),
      Job.countDocuments({ ...dashboardFilter, status: 'APPROVED' }),
      Job.countDocuments({ ...dashboardFilter, status: 'QUEUED' }),
      Job.countDocuments({ ...dashboardFilter, status: 'SENDING' }),
      Job.countDocuments({ ...dashboardFilter,
        status: {
          $in: [
            'SENT',
            'EMAIL_SENT',
            'FOLLOW_UP_1_DUE',
            'FOLLOW_UP_1_SENT',
            'FOLLOW_UP_2_DUE',
            'FOLLOW_UP_2_SENT',
            'FOLLOW_UP',
            'NO_REQUIREMENT',
          ],
        },
      }),
      Job.countDocuments({ ...dashboardFilter, status: 'FAILED' }),
      Job.countDocuments({ ...dashboardFilter, status: 'SKIPPED' }),
      Job.countDocuments({ ...dashboardFilter,
        $or: [
          { status: 'BOUNCED' },
          { 'email.status': 'bounced' },
          { 'contactVerification.status': 'invalid' },
        ],
      }),
      Contact.countDocuments(),
      Import.countDocuments(),

      // 🔴 Follow-ups Due (overdue or due today)
      Job.countDocuments({ ...dashboardFilter,
        'tracking.nextFollowUpAt': { $ne: null, $lte: endOfToday },
        status: { $nin: ['REJECTED', 'CLOSED', 'NO_REQUIREMENT', 'NO_FOLLOW_UP', 'BOUNCED'] },
      }),

      // 🟡 WhatsApp Pending
      Job.countDocuments({ ...dashboardFilter,
        $or: [
          { status: 'WHATSAPP_PENDING' },
          {
            'whatsapp.status': { $in: ['not_sent', 'copied'] },
            $or: [{ 'contact.phone': { $ne: '' } }, { 'whatsapp.phone': { $ne: '' } }],
          },
        ],
        status: { $nin: ['REJECTED', 'CLOSED', 'WHATSAPP_SENT'] },
      }),

      // 🔵 Emails Pending
      Job.countDocuments({ ...dashboardFilter,
        $or: [
          { 'email.status': 'not_sent' },
          { status: { $in: ['NEW', 'READY_TO_CONTACT', 'REVIEW', 'RESEARCHED', 'APPROVED'] } },
        ],
        status: { $nin: ['EMAIL_SENT', 'SENT', 'REJECTED', 'CLOSED'] },
      }),

      // 🟢 Applications Sent (Email sent or WhatsApp sent or in follow-up pipeline)
      Job.countDocuments({
        $or: [
          {
            status: {
              $in: [
                'EMAIL_SENT',
                'WHATSAPP_SENT',
                'SENT',
                'FOLLOW_UP_1_DUE',
                'FOLLOW_UP_1_SENT',
                'FOLLOW_UP_2_DUE',
                'FOLLOW_UP_2_SENT',
                'FOLLOW_UP',
                'REPLIED',
                'INTERVIEW',
                'NO_REQUIREMENT',
              ],
            },
          },
          { 'email.status': 'sent' },
          { 'whatsapp.status': 'sent' },
        ],
      }),

      // 💬 Replies
      Job.countDocuments({ ...dashboardFilter, status: 'REPLIED' }),

      // 🎯 Interviews
      Job.countDocuments({ ...dashboardFilter, status: 'INTERVIEW' }),

      // 📅 Total Follow-ups Pipeline (Scheduled or active follow-up stage)
      Job.countDocuments({ ...dashboardFilter,
        $or: [
          { status: { $in: ['FOLLOW_UP', 'FOLLOW_UP_1_DUE', 'FOLLOW_UP_1_SENT', 'FOLLOW_UP_2_DUE', 'FOLLOW_UP_2_SENT'] } },
          { 'tracking.nextFollowUpAt': { $ne: null } },
        ],
        status: { $nin: ['REJECTED', 'CLOSED', 'NO_REQUIREMENT', 'NO_FOLLOW_UP', 'BOUNCED'] },
      }),

      // 🚫 No Requirement
      Job.countDocuments({ ...dashboardFilter, status: { $in: ['NO_REQUIREMENT', 'NO_FOLLOW_UP'] } }),
    ]);

    const queueStatus = await queueManager.getStatus();
    const settings = await Setting.getSettings();

    const recentJobs = await Job.find(dashboardFilter).sort({ createdAt: -1 }).limit(10);
    const recentEmails = await EmailLog.find().sort({ queuedAt: -1 }).limit(5);

    res.json({
      success: true,
      stats: {
        total: totalJobs,
        new: newJobs,
        review: reviewJobs,
        approved: approvedJobs,
        queued: queuedJobs,
        sending: sendingJobs,
        sent: sentJobs,
        failed: failedJobs,
        skipped: skippedJobs,
        bounced: bouncedJobs,
        contacts: totalContacts,
        imports: totalImports,
        sentToday: queueStatus.sentToday,
        dailyLimit: settings.dailyLimit,
        queueState: queueStatus.state,
        dryRun: settings.dryRun,

        // CRM dashboard metrics
        followupsDue,
        followupsScheduled,
        noRequirement,
        whatsappPending,
        emailsPending,
        applicationsSent,
        replies,
        interviews,
        bouncedJobs,
        bouncesFoundCount: settings.bouncesFoundCount || 0,
      },
      recentJobs,
      recentEmails,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
}

export default {
  getStats,
};
