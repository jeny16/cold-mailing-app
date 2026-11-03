import logger from '../../config/logger.js';
import { Job } from '../../models/Job.js';
import {
  isJobGPTConfigured,
  listJobGPTTools,
  callJobGPTTool,
} from './jobgptClient.js';
import {
  validateSearchQuery,
  validateMappedJob,
} from './jobgptValidator.js';
import { mapJobGPTJobToLocal, mapJobGPTResults } from './jobgptMapper.js';
import { checkDuplicate } from '../duplicate/duplicateDetector.js';

export class JobGPTService {
  /**
   * Returns current integration health, credentials check, tool count, and local stats.
   */
  async getStatus() {
    const config = isJobGPTConfigured();
    let tools = [];
    let connectionError = null;
    let connected = false;

    if (config.configured && config.enabled) {
      try {
        tools = await listJobGPTTools();
        connected = true;
      } catch (err) {
        connectionError = err.message;
        connected = false;
      }
    }

    // Query local database stats for JobGPT source
    let importedCount = 0;
    let highFitCount = 0;
    let pendingApprovalCount = 0;

    try {
      importedCount = await Job.countDocuments({ source: 'jobgpt' });
      highFitCount = await Job.countDocuments({ source: 'jobgpt', jobFitScore: { $gte: 75 } });
      pendingApprovalCount = await Job.countDocuments({
        source: 'jobgpt',
        status: { $in: ['NEW', 'REVIEW', 'RESEARCHED'] },
      });
    } catch (_) {}

    return {
      connected,
      configured: config.configured,
      enabled: config.enabled,
      endpoint: config.url,
      keyPrefix: config.keyPrefix,
      toolsCount: tools.length,
      tools: tools.map((t) => ({ name: t.name, description: t.description })),
      connectionError,
      stats: {
        importedCount,
        highFitCount,
        pendingApprovalCount,
      },
    };
  }

  /**
   * Fetches credit balance from JobGPT server.
   */
  async getCredits() {
    try {
      return await callJobGPTTool('get_credits', {});
    } catch (err) {
      logger.warn({ err: err.message }, '[JobGPT Service] Failed to retrieve credits');
      return { error: err.message, credits: null };
    }
  }

  /**
   * Searches jobs through JobGPT MCP server without saving immediately (returns preview list).
   *
   * @param {Object} queryParams
   * @param {string} [queryParams.query]
   * @param {string} [queryParams.title]
   * @param {string} [queryParams.location]
   * @param {string|number} [queryParams.experience]
   * @param {number} [queryParams.limit]
   */
  async searchJobs(queryParams = {}) {
    const params = validateSearchQuery(queryParams);

    // Build arguments strictly adhering to JobGPT search_jobs inputSchema
    const titles = [];
    if (params.title && typeof params.title === 'string') {
      titles.push(params.title.trim());
    }
    if (params.query && typeof params.query === 'string') {
      const parts = params.query.split(/[,;/]+/).map((s) => s.trim()).filter(Boolean);
      titles.push(...parts);
    }
    if (!titles.length) {
      titles.push('Full Stack Developer', 'React Developer', 'Node.js Developer');
    }

    const searchArgs = {
      titles: titles.slice(0, 6),
      limit: Math.min(params.limit || 20, 50),
    };

    if (params.location && typeof params.location === 'string' && params.location.trim()) {
      const loc = params.location.trim();
      searchArgs.locations = [loc];
      if (loc.toLowerCase().includes('india')) {
        searchArgs.countries = ['IN'];
      }
    }

    if (typeof params.remote === 'boolean') {
      searchArgs.remote = params.remote;
    }

    // Call MCP search_jobs tool
    const rawResult = await callJobGPTTool('search_jobs', searchArgs);

    const mapped = mapJobGPTResults(rawResult);

    // Cross-check duplicates against our local database
    const resultsWithStatus = await Promise.all(
      mapped.map(async (job) => {
        const dupCheck = await checkDuplicate({
          company: job.company,
          role: job.role,
          hrEmail: job.hrEmail,
          jobUrl: job.sourceUrl,
        });

        // Also check if externalJobId already in database
        let existsInDb = false;
        if (job.externalJobId) {
          const existingById = await Job.findOne({
            source: 'jobgpt',
            externalJobId: job.externalJobId,
          });
          if (existingById) existsInDb = true;
        }

        return {
          ...job,
          isDuplicate: dupCheck.isDuplicate || existsInDb,
          duplicateReason: existsInDb
            ? 'Job already imported from JobGPT'
            : dupCheck.reason || '',
          alreadyImported: existsInDb,
        };
      })
    );

    return {
      totalFound: resultsWithStatus.length,
      jobs: resultsWithStatus,
    };
  }

  /**
   * Fetches matching jobs from saved searches / match criteria.
   */
  async matchJobs(options = {}) {
    const rawResult = await callJobGPTTool('match_jobs', {
      limit: options.limit || 15,
    });
    const mapped = mapJobGPTResults(rawResult);
    return {
      totalFound: mapped.length,
      jobs: mapped,
    };
  }

  /**
   * Imports selected jobs into MongoDB database with validation and duplicate protection.
   *
   * @param {Array<Object>} jobsList - List of raw or mapped jobs
   * @returns {Promise<{ importedCount: number, skippedCount: number, duplicateCount: number, imported: Array }>}
   */
  async importJobs(jobsList = []) {
    if (!Array.isArray(jobsList) || !jobsList.length) {
      return { importedCount: 0, skippedCount: 0, duplicateCount: 0, imported: [] };
    }

    let importedCount = 0;
    let duplicateCount = 0;
    let skippedCount = 0;
    const imported = [];

    for (const rawItem of jobsList) {
      const candidate = rawItem.source === 'jobgpt' && rawItem.company
        ? rawItem
        : mapJobGPTJobToLocal(rawItem);

      if (!candidate) {
        skippedCount++;
        continue;
      }

      const validCheck = validateMappedJob(candidate);
      if (!validCheck.valid) {
        logger.warn({ error: validCheck.error, candidate }, '[JobGPT Import] Skipped invalid job');
        skippedCount++;
        continue;
      }

      // Check external ID duplicate
      if (candidate.externalJobId) {
        const existingExternal = await Job.findOne({
          source: 'jobgpt',
          externalJobId: candidate.externalJobId,
        });
        if (existingExternal) {
          duplicateCount++;
          continue;
        }
      }

      // Check company & role duplicate
      const dupCheck = await checkDuplicate({
        company: candidate.company,
        role: candidate.role,
        hrEmail: candidate.hrEmail,
        jobUrl: candidate.sourceUrl,
      });

      if (dupCheck.isDuplicate) {
        candidate.isDuplicate = true;
        candidate.duplicateReason = dupCheck.reason || 'Duplicate detected';
        // Still save duplicate as SKIPPED so it appears in CRM without queueing
        candidate.status = 'SKIPPED';
        candidate.tracking = { ...candidate.tracking, status: 'SKIPPED' };
        duplicateCount++;
      }

      try {
        const saved = await Job.create(candidate);
        imported.push(saved);
        if (!dupCheck.isDuplicate) {
          importedCount++;
        }
      } catch (err) {
        // Handle MongoDB E11000 duplicate key error cleanly
        if (err.code === 11000) {
          duplicateCount++;
        } else {
          logger.error({ err: err.message, company: candidate.company }, '[JobGPT Import] Failed to save job');
          skippedCount++;
        }
      }
    }

    logger.info(
      { importedCount, duplicateCount, skippedCount },
      '[JobGPT Import] Completed import batch'
    );

    return {
      importedCount,
      duplicateCount,
      skippedCount,
      imported,
    };
  }

  /**
   * Discovers recruiters for an existing JobGPT job.
   *
   * @param {string} jobId - MongoDB Job _id
   */
  async discoverJobRecruiters(jobId) {
    const job = await Job.findById(jobId);
    if (!job) {
      throw new Error(`Job not found with ID: ${jobId}`);
    }

    const args = {
      job_id: job.externalJobId || undefined,
      company: job.company,
      title: job.role,
      url: job.sourceUrl || job.jobUrl || undefined,
    };

    const rawRecruiters = await callJobGPTTool('get_job_recruiters', args);

    // If recruiters found, attach to job notes / timeline
    const recruitersList = Array.isArray(rawRecruiters)
      ? rawRecruiters
      : rawRecruiters?.recruiters || [];

    if (recruitersList.length > 0) {
      const primary = recruitersList[0];
      const recEmail = primary.email || primary.contact_email || '';
      const recName = primary.name || primary.full_name || '';
      const recTitle = primary.title || primary.role || 'Recruiter';
      const recLinkedin = primary.linkedin || primary.linkedin_url || '';

      job.timeline.push({
        action: 'RECRUITER_DISCOVERED',
        title: 'Recruiter Discovered via JobGPT',
        description: `Found ${recName || 'Recruiter'} (${recTitle})${recEmail ? ` · ${recEmail}` : ''}`,
        createdAt: new Date(),
        meta: primary,
      });

      // Update contact if email exists and currently missing
      if (!job.contact?.email && recEmail) {
        job.contact = {
          ...job.contact,
          hrName: recName || job.contact.hrName,
          hrJobTitle: recTitle,
          email: recEmail,
          linkedin: recLinkedin || job.contact.linkedin,
        };
        job.hrEmail = recEmail;
        job.contactVerification = {
          status: 'unverified',
          reason: 'Discovered via JobGPT MCP get_job_recruiters. Requires verification before send.',
        };
      }

      await job.save();
    }

    return {
      jobId,
      recruitersCount: recruitersList.length,
      recruiters: recruitersList,
    };
  }

  /**
   * Compares candidate resume with job description to get a granular match score.
   */
  async calculateMatchScore(jobId) {
    const job = await Job.findById(jobId);
    if (!job) {
      throw new Error(`Job not found with ID: ${jobId}`);
    }

    const result = await callJobGPTTool('calculate_match_score', {
      job_id: job.externalJobId || undefined,
      job_description: job.description || `${job.role} at ${job.company}. Requirements: ${job.requirements.join(', ')}`,
    });

    job.timeline.push({
      action: 'RESUME_SCORED',
      title: 'JobGPT Resume Match Score',
      description: `Resume match evaluated via JobGPT MCP: ${JSON.stringify(result)}`,
      createdAt: new Date(),
      meta: result,
    });
    await job.save();

    return result;
  }

  /**
   * Generates a tailored resume for a specific job opening.
   */
  async generateTailoredResume(jobId) {
    const job = await Job.findById(jobId);
    if (!job) {
      throw new Error(`Job not found with ID: ${jobId}`);
    }

    const result = await callJobGPTTool('generate_resume_for_job', {
      job_id: job.externalJobId || undefined,
      company: job.company,
      role: job.role,
      description: job.description,
    });

    job.timeline.push({
      action: 'RESUME_GENERATED',
      title: 'Tailored Resume Generated',
      description: 'JobGPT tailored resume generated for this opening.',
      createdAt: new Date(),
      meta: result,
    });
    await job.save();

    return result;
  }
}

export const jobgptService = new JobGPTService();
export default jobgptService;
