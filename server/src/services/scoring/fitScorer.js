/**
 * Candidate Profile & Scoring Engine for Job-Fit Matching.
 * Matches job specifications (role, tech stack, requirements, work mode, experience)
 * against Jeny's profile to compute a transparent, explainable 0-100 fit score.
 */

export const DEFAULT_CANDIDATE_PROFILE = {
  name: 'Jeny Pansuriya',
  primaryRoles: [
    'full stack',
    'full-stack',
    'mern',
    'react',
    'node',
    'node.js',
    'frontend',
    'front end',
    'backend',
    'back end',
    'web developer',
    'software engineer',
    'software developer',
    'javascript',
    'typescript',
  ],
  coreSkills: [
    'react',
    'react.js',
    'reactjs',
    'node',
    'node.js',
    'nodejs',
    'express',
    'express.js',
    'expressjs',
    'mongodb',
    'javascript',
    'typescript',
    'rest api',
    'rest apis',
    'restful',
    'next.js',
    'nextjs',
    'redux',
    'tailwind',
    'html',
    'css',
  ],
  secondarySkills: [
    'git',
    'github',
    'sql',
    'postgresql',
    'mysql',
    'docker',
    'aws',
    'graphql',
    'jest',
    'vitest',
  ],
  preferredLocations: ['remote', 'ahmedabad', 'india', 'work from home', 'wfh', 'hybrid'],
  preferredExperienceMin: 0,
  preferredExperienceMax: 4,
};

/**
 * Normalizes text for keyword matching
 */
function cleanText(text) {
  if (!text || typeof text !== 'string') return '';
  return text.toLowerCase().replace(/[^a-z0-9+#.]+/g, ' ').trim();
}

/**
 * Calculates the Job-Fit Score (0 to 100) and breakdown of matching reasons.
 *
 * @param {Object} job - The job document or raw input
 * @param {Object} [profile] - Optional custom candidate profile
 * @returns {{ score: number, reasons: string[] }}
 */
export function calculateJobFit(job = {}, profile = DEFAULT_CANDIDATE_PROFILE) {
  let score = 0;
  const reasons = [];

  const roleText = cleanText(job.role || '');
  const techStackText = cleanText(job.techStack || '');
  const reqsText = Array.isArray(job.requirements)
    ? cleanText(job.requirements.join(' '))
    : cleanText(job.requirements || '');
  const descText = cleanText(job.description || '');
  const allSkillsContext = `${techStackText} ${reqsText} ${descText}`;

  // 1. Role Title Relevance (up to 35 points)
  let roleMatched = false;
  const highMatchKeywords = ['full stack', 'full-stack', 'mern', 'react', 'node', 'frontend', 'backend'];
  for (const kw of highMatchKeywords) {
    if (roleText.includes(kw)) {
      score += 35;
      reasons.push(`High role relevance: Matches core focus area (${kw}) (+35%)`);
      roleMatched = true;
      break;
    }
  }

  if (!roleMatched) {
    const secondaryRoles = ['software engineer', 'software developer', 'web developer', 'javascript', 'typescript'];
    for (const kw of secondaryRoles) {
      if (roleText.includes(kw)) {
        score += 20;
        reasons.push(`Moderate role relevance: Software development position (${kw}) (+20%)`);
        roleMatched = true;
        break;
      }
    }
  }

  if (!roleMatched && roleText) {
    score += 5;
    reasons.push('General engineering/tech position (+5%)');
  }

  // 2. Tech Stack & Skills Match (up to 40 points)
  const matchedCoreSkills = [];
  for (const skill of profile.coreSkills) {
    // Check if skill is present as a standalone or boundary keyword
    const pattern = new RegExp(`\\b${skill.replace('.', '\\.')}\\b`, 'i');
    if (pattern.test(allSkillsContext) || pattern.test(roleText)) {
      if (!matchedCoreSkills.some((s) => s.toLowerCase() === skill.toLowerCase().replace('.js', '').replace('js', ''))) {
        matchedCoreSkills.push(skill);
      }
    }
  }

  const coreSkillPoints = Math.min(30, matchedCoreSkills.length * 8);
  if (matchedCoreSkills.length > 0) {
    score += coreSkillPoints;
    reasons.push(`Core skills aligned: ${matchedCoreSkills.slice(0, 5).join(', ')} (+${coreSkillPoints}%)`);
  }

  const matchedSecondarySkills = [];
  for (const skill of profile.secondarySkills) {
    const pattern = new RegExp(`\\b${skill}\\b`, 'i');
    if (pattern.test(allSkillsContext)) {
      matchedSecondarySkills.push(skill);
    }
  }
  const secondarySkillPoints = Math.min(10, matchedSecondarySkills.length * 3);
  if (matchedSecondarySkills.length > 0) {
    score += secondarySkillPoints;
    reasons.push(`Bonus stack match: ${matchedSecondarySkills.join(', ')} (+${secondarySkillPoints}%)`);
  }

  // 3. Remote / Work Mode / Location Preference (up to 15 points)
  const isRemote =
    job.remote === true ||
    (typeof job.remote === 'string' &&
      (job.remote.toLowerCase().includes('remote') || job.remote.toLowerCase().includes('wfh'))) ||
    cleanText(job.job?.workMode || '').includes('remote') ||
    cleanText(job.location || '').includes('remote');

  if (isRemote) {
    score += 15;
    reasons.push('Remote flexibility: Fully remote opening (+15%)');
  } else {
    const loc = cleanText(job.location || job.job?.location || '');
    if (loc.includes('ahmedabad') || loc.includes('gujarat')) {
      score += 15;
      reasons.push('Location match: Local opening in Ahmedabad (+15%)');
    } else if (loc.includes('india') || loc.includes('hybrid')) {
      score += 10;
      reasons.push('Geographic alignment: India / Hybrid (+10%)');
    }
  }

  // 4. Experience Level Fit (up to 10 points)
  const expRaw = String(job.job?.experienceRequired || job.experience || '').toLowerCase();
  if (expRaw) {
    if (
      expRaw.includes('0') ||
      expRaw.includes('1') ||
      expRaw.includes('2') ||
      expRaw.includes('3') ||
      expRaw.includes('junior') ||
      expRaw.includes('entry') ||
      expRaw.includes('fresher')
    ) {
      score += 10;
      reasons.push(`Experience level matches: ${expRaw} (+10%)`);
    } else if (expRaw.includes('4') || expRaw.includes('5')) {
      score += 7;
      reasons.push(`Mid-level experience fit: ${expRaw} (+7%)`);
    } else {
      score += 3;
      reasons.push(`Experience specified: ${expRaw} (+3%)`);
    }
  } else {
    // If no experience specified, assume compatible
    score += 5;
    reasons.push('Experience requirement flexible (+5%)');
  }

  // Ensure score stays within [0, 100]
  score = Math.max(0, Math.min(100, Math.round(score)));

  return {
    score,
    reasons,
  };
}

export default {
  DEFAULT_CANDIDATE_PROFILE,
  calculateJobFit,
};
