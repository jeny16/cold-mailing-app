/**
 * Template engine for personalized job applications and WhatsApp outreach.
 * Replaces {{variable}} placeholders with values.
 */
export function renderTemplate(templateString, variables = {}) {
  if (!templateString || typeof templateString !== 'string') return '';

  return templateString.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key) => {
    if (Object.prototype.hasOwnProperty.call(variables, key)) {
      const val = variables[key];
      return val !== null && val !== undefined ? String(val) : '';
    }
    return match;
  });
}

/**
 * Detects role variant from role title, techStack, and requirements.
 * Returns: 'react_next' | 'nodejs_backend' | 'mern_fullstack'
 */
export function detectRoleVariant(role = '', techStack = '', requirements = []) {
  const combined = `${role} ${techStack} ${Array.isArray(requirements) ? requirements.join(' ') : ''}`.toLowerCase();
  
  const isReact = combined.includes('react') || combined.includes('next');
  const isNode = combined.includes('node') || combined.includes('backend') || combined.includes('api') || combined.includes('express');

  if (isReact && !isNode) {
    return 'react_next';
  }
  if (isNode && !isReact) {
    return 'nodejs_backend';
  }
  return 'mern_fullstack';
}

/**
 * Returns role-specific technical evidence paragraph matching candidate experience.
 */
export function getRoleSpecificTechnicalParagraph(variant) {
  switch (variant) {
    case 'react_next':
      return "I specialize in responsive, high-performance web applications using React.js and Next.js, building modular component architectures, managing client/server state, integrating REST APIs, and optimizing web vitals.";
    case 'nodejs_backend':
      return "I focus on backend architecture and API engineering with Node.js and Express, designing scalable MongoDB databases, secure REST APIs, real-time communication via Socket.IO, and background queues using Redis and BullMQ.";
    case 'mern_fullstack':
    default:
      return "I've worked on real-world e-commerce and business applications, including REST APIs, AWS deployments, real-time features with Socket.IO, and background processing with Redis and BullMQ.";
  }
}

/**
 * Generates explainable personalization match reason for the vacancy.
 */
export function getPersonalizationReason(role = '', company = '', variant = 'mern_fullstack') {
  switch (variant) {
    case 'react_next':
      return `Direct alignment with ${role} at ${company}: proven frontend depth in React.js, Next.js, component architecture, and responsive UI engineering.`;
    case 'nodejs_backend':
      return `Direct alignment with ${role} at ${company}: strong backend foundation in Node.js, Express, MongoDB database design, Socket.IO real-time features, and Redis/BullMQ background queues.`;
    case 'mern_fullstack':
    default:
      return `Full-stack MERN fit for ${role} at ${company}: hands-on experience across React/Next.js client interfaces, Node/Express REST APIs, MongoDB, and production deployment workflows.`;
  }
}

/**
 * Builds the complete variable dictionary for a specific job and settings.
 */
export function buildTemplateContext(job = {}, settings = {}) {
  const hrName = (job.contact?.hrName || job.hrName || '').trim();
  const hrNameOrHiringTeam = hrName ? hrName : 'Hiring Team';

  const senderName = settings.senderName || 'Jeny Pansuriya';
  const senderEmail = settings.senderEmail || 'jenypansuriya2004@gmail.com';
  const senderPhone = settings.senderPhone || '+91 8511998086';
  const portfolioUrl = settings.portfolioUrl || 'https://jenypansuriya.in';
  const githubUrl = settings.githubUrl || 'https://github.com/jeny16';

  const variant = job.roleVariant || detectRoleVariant(job.role, job.techStack, job.requirements);
  const technicalParagraph = getRoleSpecificTechnicalParagraph(variant);
  const personalizationReason = job.personalizationReason || getPersonalizationReason(job.role, job.company, variant);

  return {
    company: job.company || '',
    role: job.role || '',
    hrName: hrName,
    hrNameOrHiringTeam: hrNameOrHiringTeam,
    location: job.location || job.job?.location || '',
    jobUrl: job.jobUrl || job.job?.jobUrl || '',
    senderName,
    senderEmail,
    senderPhone,
    portfolioUrl,
    githubUrl,
    variant,
    technicalParagraph,
    personalizationReason,
    // Support AI agent placeholders like in sample-jobs.json
    YOUR_EMAIL: senderEmail,
    YOUR_PHONE: senderPhone,
    YOUR_GITHUB: githubUrl,
  };
}

/**
 * Cleans the email signature so it only keeps:
 * Best regards,
 * <Sender Name>
 * and removes any other trailing lines (portfolio, github, phone, email, title).
 */
export function cleanSignature(body, senderName = 'Jeny Pansuriya') {
  if (!body || typeof body !== 'string') return '';
  return body
    .replace(/Best\s+regards,?\s*\n\s*([^\n]+)[\s\S]*$/i, (match, name) => {
      const cleanName = name && !name.includes(':') && !name.toLowerCase().includes('developer') ? name.trim() : senderName;
      return `Best regards,\n${cleanName}`;
    })
    .trim();
}

/**
 * Renders both subject and body (text and HTML) for a job.
 * If the job provides an "email" object with subject and body from AI research,
 * it uses that content directly, replacing sender tokens as appropriate.
 */
export function personalizeEmail(job, settings) {
  const context = buildTemplateContext(job, settings);

  let rawSubject = '';
  let rawBody = '';

  // 1. Prefer AI-supplied email content
  if (job?.email?.subject && job?.email?.body) {
    rawSubject = job.email.subject;
    rawBody = job.email.body;
  } else {
    // 2. Fall back to settings template
    rawSubject = settings.emailSubjectTemplate || 'Application for {{role}} – {{company}}';
    rawBody = settings.emailBodyTemplate || '';
  }

  // Substitute any template or sender placeholders (e.g. {{YOUR_EMAIL}}, {{YOUR_PHONE}}, {{company}}, {{technicalParagraph}})
  const subject = renderTemplate(rawSubject, context);
  let textBody = renderTemplate(rawBody, context);

  // Clean signature: keep only "Best regards,\n<Sender Name>"
  textBody = cleanSignature(textBody, context.senderName);

  // Convert plain text newlines into clean HTML paragraphs
  const htmlBody = textBody
    .split('\n\n')
    .map((paragraph) => `<p style="margin: 0 0 14px 0; line-height: 1.6;">${paragraph.replace(/\n/g, '<br/>')}</p>`)
    .join('');

  return {
    subject,
    textBody,
    htmlBody,
    context,
  };
}

/**
 * Strips phone formatting into clean international format (digits only).
 * Handles Indian numbers (10 digits -> 91xxxxxxxxxx).
 */
export function cleanPhoneNumber(phone) {
  if (!phone || typeof phone !== 'string') return '';
  let cleaned = phone.replace(/[^\d]/g, '');
  if (cleaned.length === 10) {
    cleaned = '91' + cleaned;
  }
  return cleaned;
}

/**
 * Generates personalized WhatsApp outreach message for a job.
 */
export function generateWhatsAppMessage(job = {}, settings = {}) {
  // If already provided on job object and not empty, use that
  if (job?.whatsapp?.message && typeof job.whatsapp.message === 'string' && job.whatsapp.message.trim().length > 0) {
    return job.whatsapp.message.trim();
  }

  const context = buildTemplateContext(job, settings);
  const template = settings.whatsappMessageTemplate ||
    `Hi {{hrNameOrHiringTeam}}, I'm {{senderName}}, a Full Stack Developer (React / Node.js). I noticed the opening for {{role}} at {{company}} and would love to connect. You can view my portfolio at {{portfolioUrl}}. May I share my resume with you?`;

  return renderTemplate(template, context).trim();
}

/**
 * Renders standardized follow-up subject and body for a job.
 */
export function personalizeFollowUpEmail(job, settings = {}) {
  const context = buildTemplateContext(job, settings);

  const rawSubject = settings.followUpSubjectTemplate || 'Following up: Application for {{role}} – {{company}}';
  const rawBody = settings.followUpBodyTemplate ||
    `Dear {{hrNameOrHiringTeam}},\n\nI wanted to follow up on my application for the {{role}} position at {{company}}.\n\nI'm still interested in the opportunity and would appreciate any update regarding my application or the next steps in the hiring process.\n\nPlease let me know if you need any additional information.\n\nThank you for your time.\n\nRegards,\n{{senderName}}`;

  const subject = renderTemplate(rawSubject, context);
  let textBody = renderTemplate(rawBody, context);
  textBody = cleanSignature(textBody, context.senderName);

  const htmlBody = textBody
    .split('\n\n')
    .map((paragraph) => `<p style="margin: 0 0 14px 0; line-height: 1.6;">${paragraph.replace(/\n/g, '<br/>')}</p>`)
    .join('');

  return {
    subject,
    textBody,
    htmlBody,
  };
}

/**
 * Generates the WhatsApp Click-to-Chat URL
 * Example: https://wa.me/917600436632?text=...
 */
export function generateWhatsAppUrl(phone, message) {
  const cleanPhone = cleanPhoneNumber(phone);
  if (!cleanPhone) return '';
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message || '')}`;
}

/**
 * Generates personalized LinkedIn connection draft (<= 300 chars) or full recruiter InMail message.
 */
export function generateLinkedInMessage(job = {}, settings = {}, options = {}) {
  if (job?.linkedin?.message && typeof job.linkedin.message === 'string' && job.linkedin.message.trim().length > 0) {
    return job.linkedin.message.trim();
  }

  const context = buildTemplateContext(job, settings);
  const isFullInMail = options.type === 'inmail' || options.fullMessage === true;

  const defaultConnectionTemplate = `Hi {{hrNameOrHiringTeam}}, I came across the {{role}} opening at {{company}}. With experience in React, Node.js & modern web development, I'd love to connect and share my background! – {{senderName}}`;
  const defaultInMailTemplate = `Hi {{hrNameOrHiringTeam}},\n\nI came across the {{role}} opening at {{company}} and I'm interested in applying.\n\nI'm a Full Stack Developer experienced with React.js, Next.js, Node.js, Express.js and MongoDB. I've also worked on application deployment, REST APIs and real-time features.\n\nHere is my portfolio: {{portfolioUrl}}\n\nCould you please let me know if the position is still open and whether I can share my resume?\n\nThanks!\n{{senderName}}`;

  const template = settings.linkedinMessageTemplate || (isFullInMail ? defaultInMailTemplate : defaultConnectionTemplate);

  let rendered = renderTemplate(template, context).trim();
  if (!isFullInMail && rendered.length > 300) {
    rendered = rendered.substring(0, 297).trim() + '...';
  }
  return rendered;
}

/**
 * Generates full LinkedIn recruiter message.
 */
export function generateLinkedInRecruiterMessage(job = {}, settings = {}) {
  return generateLinkedInMessage(job, settings, { type: 'inmail' });
}

export default {
  renderTemplate,
  buildTemplateContext,
  detectRoleVariant,
  getRoleSpecificTechnicalParagraph,
  getPersonalizationReason,
  personalizeEmail,
  personalizeFollowUpEmail,
  cleanPhoneNumber,
  generateWhatsAppMessage,
  generateWhatsAppUrl,
  generateLinkedInMessage,
  generateLinkedInRecruiterMessage,
};


