import logger from '../config/logger.js';
import { jobgptService } from '../services/jobgpt/jobgptService.js';
import { listJobGPTTools } from '../services/jobgpt/jobgptClient.js';

export async function getStatus(req, res) {
  try {
    const status = await jobgptService.getStatus();
    res.json({ success: true, data: status });
  } catch (err) {
    logger.error({ err: err.message }, '[JobGPT Controller] getStatus failed');
    res.status(500).json({ success: false, error: err.message });
  }
}

export async function getTools(req, res) {
  try {
    const tools = await listJobGPTTools();
    res.json({ success: true, data: tools });
  } catch (err) {
    logger.error({ err: err.message }, '[JobGPT Controller] getTools failed');
    res.status(500).json({ success: false, error: err.message });
  }
}

export async function getCredits(req, res) {
  try {
    const credits = await jobgptService.getCredits();
    res.json({ success: true, data: credits });
  } catch (err) {
    logger.error({ err: err.message }, '[JobGPT Controller] getCredits failed');
    res.status(500).json({ success: false, error: err.message });
  }
}

export async function searchJobs(req, res) {
  try {
    const result = await jobgptService.searchJobs(req.body);
    res.json({ success: true, data: result });
  } catch (err) {
    logger.error({ err: err.message }, '[JobGPT Controller] searchJobs failed');
    res.status(500).json({ success: false, error: err.message });
  }
}

export async function matchJobs(req, res) {
  try {
    const result = await jobgptService.matchJobs(req.body);
    res.json({ success: true, data: result });
  } catch (err) {
    logger.error({ err: err.message }, '[JobGPT Controller] matchJobs failed');
    res.status(500).json({ success: false, error: err.message });
  }
}

export async function importJobs(req, res) {
  try {
    const { jobs } = req.body;
    if (!Array.isArray(jobs) || !jobs.length) {
      return res.status(400).json({ success: false, error: 'Request body must contain an array of jobs' });
    }
    const result = await jobgptService.importJobs(jobs);
    res.json({ success: true, data: result });
  } catch (err) {
    logger.error({ err: err.message }, '[JobGPT Controller] importJobs failed');
    res.status(500).json({ success: false, error: err.message });
  }
}

export async function discoverRecruiters(req, res) {
  try {
    const { jobId } = req.body;
    if (!jobId) {
      return res.status(400).json({ success: false, error: 'jobId is required' });
    }
    const result = await jobgptService.discoverJobRecruiters(jobId);
    res.json({ success: true, data: result });
  } catch (err) {
    logger.error({ err: err.message }, '[JobGPT Controller] discoverRecruiters failed');
    res.status(500).json({ success: false, error: err.message });
  }
}

export async function calculateResumeScore(req, res) {
  try {
    const { jobId } = req.body;
    if (!jobId) {
      return res.status(400).json({ success: false, error: 'jobId is required' });
    }
    const result = await jobgptService.calculateMatchScore(jobId);
    res.json({ success: true, data: result });
  } catch (err) {
    logger.error({ err: err.message }, '[JobGPT Controller] calculateResumeScore failed');
    res.status(500).json({ success: false, error: err.message });
  }
}

export async function generateResume(req, res) {
  try {
    const { jobId } = req.body;
    if (!jobId) {
      return res.status(400).json({ success: false, error: 'jobId is required' });
    }
    const result = await jobgptService.generateTailoredResume(jobId);
    res.json({ success: true, data: result });
  } catch (err) {
    logger.error({ err: err.message }, '[JobGPT Controller] generateResume failed');
    res.status(500).json({ success: false, error: err.message });
  }
}
