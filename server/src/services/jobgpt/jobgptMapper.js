import { calculateJobFit } from '../scoring/fitScorer.js';
import {
  personalizeEmail,
  generateWhatsAppMessage,
  generateLinkedInMessage,
} from '../personalization/templateEngine.js';
import { generateJobKey, normalizeEmail } from '../duplicate/duplicateDetector.js';

/**
 * Extracts a string or array into an array of clean string items.
 */
function toArrayOfStrings(val) {
  if (!val) return [];
  if (Array.isArray(val)) {
    return val
      .map((item) => (typeof item === 'string' ? item.trim() : item?.name || String(item)))
      .filter(Boolean);
  }
  if (typeof val === 'string') {
    return val
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

/**
 * Normalizes a raw JobGPT vacancy object into the local application's Job model structure.
 *
 * @param {Object} raw - Raw job object from search_jobs, match_jobs, or get_job
 * @returns {Object} Normalized job object ready for insertion / validation
 */
export function mapJobGPTJobToLocal(raw = {}) {
  if (!raw || typeof raw !== 'object') return null;

  // Extract company (handle both string and nested object from JobGPT)
  let company = 'Unknown Company';
  let companyWebsite = '';
  let companyLinkedin = '';

  if (raw.company && typeof raw.company === 'object') {
    company = (raw.company.name || raw.company.company_name || 'Unknown Company').trim();
    companyWebsite = (raw.company.website_url || raw.company.website || '').trim();
    companyLinkedin = (raw.company.linkedin_url || raw.company.linkedin || '').trim();
  } else if (typeof raw.company === 'string' && raw.company.trim()) {
    company = raw.company.trim();
  } else if (raw.company_name || raw.employer || raw.organization) {
    company = String(raw.company_name || raw.employer || raw.organization).trim();
  }

  // Extract role title
  const role = (
    raw.title ||
    raw.role ||
    raw.job_title ||
    raw.position ||
    raw.designation ||
    'Software Developer'
  ).trim();

  // Extract location & remote flag
  const location = (
    raw.location ||
    raw.city ||
    raw.work_location ||
    raw.workplace ||
    'India'
  ).trim();

  const locLower = location.toLowerCase();
  const remote =
    Boolean(raw.remote) ||
    locLower.includes('remote') ||
    locLower.includes('wfh') ||
    locLower.includes('work from home') ||
    locLower.includes('anywhere');

  const workMode = remote
    ? 'Remote'
    : locLower.includes('hybrid')
    ? 'Hybrid'
    : 'Work From Office';

  // Extract job URL and external ID
  const externalJobId = String(
    raw.id || raw.job_id || raw.external_id || raw.externalJobId || ''
  ).trim();

  const jobUrl = (
    raw.url ||
    raw.job_url ||
    raw.apply_url ||
    raw.source_url ||
    raw.link ||
    companyWebsite ||
    ''
  ).trim();

  // Extract tech stack & requirements
  const rawSkills = raw.skills || raw.tech_stack || raw.technologies || raw.stack || [];
  const skillsArray = toArrayOfStrings(rawSkills);
  const techStack = skillsArray.join(', ');

  const rawReqs = raw.requirements || raw.qualifications || raw.responsibilities || [];
  const requirements = toArrayOfStrings(rawReqs);

  // Description: sanitize HTML tags if provided by JobGPT
  let rawDesc = (raw.description || raw.job_description || raw.summary || raw.details || '').trim();
  if (rawDesc.includes('<') && rawDesc.includes('>')) {
    rawDesc = rawDesc.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  }
  const description = rawDesc;

  // Experience and employment type
  const experienceRequired = String(
    raw.experienceLevel ||
    raw.experience ||
    raw.experience_required ||
    raw.min_experience ||
    raw.years_experience ||
    '1–3 Years'
  ).trim();

  const employmentType = (
    raw.employment_type ||
    raw.type ||
    raw.job_type ||
    'Full-Time'
  ).trim();

  // Recruiter & Contact parsing if provided by JobGPT
  let hrName = '';
  let hrEmail = '';
  let hrPhone = '';
  let linkedinUrl = '';

  const recruiter = raw.recruiter || raw.contact || raw.hiring_manager;
  if (recruiter && typeof recruiter === 'object') {
    hrName = (recruiter.name || recruiter.full_name || '').trim();
    hrEmail = normalizeEmail(recruiter.email || recruiter.contact_email || '');
    hrPhone = (recruiter.phone || recruiter.mobile || '').trim();
    linkedinUrl = (recruiter.linkedin || recruiter.linkedin_url || '').trim();
  } else {
    hrEmail = normalizeEmail(raw.email || raw.contact_email || raw.hr_email || '');
    hrName = (raw.hr_name || raw.contact_name || '').trim();
  }

  // Pre-calculate fit score using candidate profile (1-3 yrs MERN/React/Node, Ahmedabad/Remote)
  const fitEvaluation = calculateJobFit({
    role,
    techStack,
    requirements,
    description,
    location,
    workMode,
    experienceRequired,
  });

  const normalizedJobKey = generateJobKey(company, role, jobUrl);

  const localJob = {
    company,
    role,
    jobType: 'specific_opening',
    source: 'jobgpt',
    sourceCompany: company,
    sourceUrl: jobUrl,
    externalJobId,
    sourcePayload: raw,
    location,
    remote,
    description,
    techStack,
    requirements,
    postedDate: raw.posted_date || raw.created_at || new Date().toISOString().split('T')[0],
    normalizedJobKey,
    hrName,
    hrEmail,
    normalizedHrEmail: hrEmail,
    contact: {
      hrName,
      hrJobTitle: recruiter?.title || 'HR / Recruitment Team',
      email: hrEmail,
      phone: hrPhone,
      whatsapp: hrPhone,
      linkedin: linkedinUrl,
    },
    job: {
      jobUrl,
      source: 'JobGPT MCP',
      location,
      workMode,
      employmentType,
      experienceRequired,
      requirements,
      techStack,
      postedDate: raw.posted_date || '',
    },
    contactVerification: {
      status: hrEmail ? 'unverified' : 'missing',
      reason: hrEmail
        ? 'Discovered via JobGPT MCP. Requires mailbox deliverability & MX verification before dispatch.'
        : 'No direct email published in JobGPT listing.',
    },
    status: 'NEW',
    applicationStatus: 'NOT_APPLIED',
    emailStatus: 'DRAFT',
    responseStatus: 'NO_RESPONSE',
    jobFitScore: fitEvaluation.score,
    jobFitReasons: fitEvaluation.reasons,
    isDuplicate: false,
    duplicateReason: '',
    importedAt: new Date(),
    lastSyncedAt: new Date(),
    timeline: [
      {
        action: 'IMPORTED',
        title: 'Discovered via JobGPT MCP',
        description: `Imported from 6figr JobGPT MCP (Ext ID: ${externalJobId || 'N/A'}). Computed fit score: ${fitEvaluation.score}%.`,
        createdAt: new Date(),
        meta: {
          externalJobId,
          score: fitEvaluation.score,
          reasons: fitEvaluation.reasons,
        },
      },
    ],
  };

  // Generate draft email & outreach messages
  try {
    const personalized = personalizeEmail(localJob);
    localJob.email = {
      to: hrEmail,
      subject: personalized.subject,
      body: personalized.body,
      status: 'not_sent',
    };
  } catch (_) {
    localJob.email = {
      to: hrEmail,
      subject: `Application for ${role} – ${company}`,
      body: '',
      status: 'not_sent',
    };
  }

  try {
    localJob.whatsapp = {
      phone: hrPhone,
      message: generateWhatsAppMessage(localJob),
      status: 'not_sent',
    };
  } catch (_) {
    localJob.whatsapp = { phone: hrPhone, message: '', status: 'not_sent' };
  }

  try {
    localJob.linkedin = {
      profileUrl: linkedinUrl,
      message: generateLinkedInMessage(localJob),
      status: 'not_contacted',
    };
  } catch (_) {
    localJob.linkedin = { profileUrl: linkedinUrl, message: '', status: 'not_contacted' };
  }

  return localJob;
}

/**
 * Maps an array of JobGPT results into an array of local job records.
 */
export function mapJobGPTResults(rawList = []) {
  if (!Array.isArray(rawList)) {
    if (rawList && Array.isArray(rawList.jobs)) return mapJobGPTResults(rawList.jobs);
    if (rawList && Array.isArray(rawList.results)) return mapJobGPTResults(rawList.results);
    if (rawList && Array.isArray(rawList.data)) return mapJobGPTResults(rawList.data);
    return [];
  }
  return rawList.map(mapJobGPTJobToLocal).filter(Boolean);
}
