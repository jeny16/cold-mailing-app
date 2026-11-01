import mongoose from 'mongoose';

const DEFAULT_SUBJECT_TEMPLATE = 'Application for {{role}} – {{company}}';

const DEFAULT_BODY_TEMPLATE = `Dear {{hrNameOrHiringTeam}},

I came across the {{role}} opening at {{company}} and would like to be considered.

I'm a Full Stack Developer with hands-on experience building and deploying web applications using React.js, Next.js, Node.js, Express.js and MongoDB.

I've worked on real-world e-commerce and business applications, including REST APIs, AWS deployments, real-time features with Socket.IO, and background processing with Redis and BullMQ.

My portfolio: {{portfolioUrl}}
GitHub: {{githubUrl}}

I've attached my resume for your consideration. Would you be available to discuss the opportunity?

Thank you for your time.

Regards,
{{senderName}}
Full Stack Developer
{{senderPhone}}
{{senderEmail}}`;

const DEFAULT_WHATSAPP_TEMPLATE = `Hi {{hrNameOrHiringTeam}}, I'm {{senderName}}, a Full Stack Developer (React / Node.js). I noticed the opening for {{role}} at {{company}} and would love to connect. You can view my portfolio at {{portfolioUrl}}. May I share my resume with you?`;

const DEFAULT_FOLLOW_UP_SUBJECT_TEMPLATE = 'Following up: Application for {{role}} – {{company}}';

const DEFAULT_FOLLOW_UP_BODY_TEMPLATE = `Dear {{hrNameOrHiringTeam}},

I wanted to follow up on my application for the {{role}} position at {{company}}.

I'm still interested in the opportunity and would appreciate any update regarding my application or the next steps in the hiring process.

Please let me know if you need any additional information.

Thank you for your time.

Regards,
{{senderName}}`;

const DEFAULT_LINKEDIN_TEMPLATE = `Hi {{hrNameOrHiringTeam}},

I came across the {{role}} opening at {{company}} and I'm interested in applying.

I'm a Full Stack Developer experienced with React.js, Next.js, Node.js, Express.js and MongoDB. I've also worked on application deployment, REST APIs and real-time features.

Here is my portfolio: {{portfolioUrl}}

Could you please let me know if the position is still open and whether I can share my resume?

Thanks!
{{senderName}}`;

const SettingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'global_settings',
      unique: true,
    },
    senderName: {
      type: String,
      default: () => process.env.SENDER_NAME,
    },
    senderEmail: {
      type: String,
      default: () => process.env.SENDER_EMAIL,
    },
    senderPhone: {
      type: String,
      default: () => process.env.SENDER_PHONE,
    },
    portfolioUrl: {
      type: String,
      default: () => process.env.PORTFOLIO_URL,
    },
    githubUrl: {
      type: String,
      default: () => process.env.GITHUB_URL,
    },
    resumePath: {
      type: String,
      default: () => process.env.RESUME_PATH || 'attachments/Jeny_Pansuriya_Resume.pdf',
    },
    emailSubjectTemplate: {
      type: String,
      default: DEFAULT_SUBJECT_TEMPLATE,
    },
    emailBodyTemplate: {
      type: String,
      default: DEFAULT_BODY_TEMPLATE,
    },
    followUpSubjectTemplate: {
      type: String,
      default: DEFAULT_FOLLOW_UP_SUBJECT_TEMPLATE,
    },
    followUpBodyTemplate: {
      type: String,
      default: DEFAULT_FOLLOW_UP_BODY_TEMPLATE,
    },
    whatsappMessageTemplate: {
      type: String,
      default: DEFAULT_WHATSAPP_TEMPLATE,
    },
    linkedinMessageTemplate: {
      type: String,
      default: DEFAULT_LINKEDIN_TEMPLATE,
    },

    dailyLimit: {
      type: Number,
      default: () => parseInt(process.env.DAILY_EMAIL_LIMIT, 10) || 50,
    },
    minDelaySeconds: {
      type: Number,
      default: () => parseInt(process.env.MIN_DELAY_SECONDS, 10) || 5,
    },
    maxDelaySeconds: {
      type: Number,
      default: () => parseInt(process.env.MAX_DELAY_SECONDS, 10) || 15,
    },
    maxEmailsPerRun: {
      type: Number,
      default: () => parseInt(process.env.MAX_EMAILS_PER_RUN, 10) || 25,
    },
    dryRun: {
      type: Boolean,
      default: () => (process.env.DRY_RUN !== undefined ? process.env.DRY_RUN === 'true' : true),
    },
    // IMAP Reply Tracking Configuration
    imapHost: {
      type: String,
      default: () => process.env.IMAP_HOST || 'imap.gmail.com',
    },
    imapPort: {
      type: Number,
      default: () => parseInt(process.env.IMAP_PORT, 10) || 993,
    },
    imapSecure: {
      type: Boolean,
      default: () => (process.env.IMAP_SECURE !== undefined ? process.env.IMAP_SECURE === 'true' : true),
    },
    imapUser: {
      type: String,
      default: () => process.env.IMAP_USER || process.env.SMTP_USER || '',
    },
    imapPassword: {
      type: String,
      default: () => process.env.IMAP_PASSWORD || process.env.SMTP_PASSWORD || '',
    },
    autoCheckReplies: {
      type: Boolean,
      default: false,
    },
    lastReplyCheckAt: {
      type: Date,
      default: null,
    },
    repliesFoundCount: {
      type: Number,
      default: 0,
    },
    bouncesFoundCount: {
      type: Number,
      default: 0,
    },
    lastBounceCheckAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

SettingSchema.statics.getSettings = async function () {
  let settings = await this.findOne({ key: 'global_settings' });
  if (!settings) {
    settings = await this.create({ key: 'global_settings' });
  }
  return settings;
};

export const Setting = mongoose.models.Setting || mongoose.model('Setting', SettingSchema);
export default Setting;
