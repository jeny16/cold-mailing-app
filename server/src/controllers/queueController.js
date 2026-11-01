import { queueManager } from '../services/queue/queueService.js';
import { Job } from '../models/Job.js';

export async function getQueueStatus(req, res) {
  try {
    const status = await queueManager.getStatus();

    const queuedJobs = await Job.find({ status: { $in: ['QUEUED', 'SENDING'] } }).sort({ importedAt: 1 });
    const failedJobs = await Job.find({ status: 'FAILED' }).sort({ updatedAt: -1 });
    const debouncedJobs = await Job.find({ status: 'SKIPPED' }).sort({ updatedAt: -1 });

    res.json({
      success: true,
      ...status,
      queuedJobs,
      failedJobs,
      debouncedJobs,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function restoreDebouncedJob(req, res) {
  try {
    const { jobId } = req.params;
    const job = await queueManager.retryJob(jobId);
    res.json({ success: true, message: 'Job restored to queue', job });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
}

export async function startQueue(req, res) {
  try {
    const result = await queueManager.startQueue();
    res.json({ success: true, result });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function pauseQueue(req, res) {
  try {
    const result = queueManager.pauseQueue();
    res.json({ success: true, result });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function retryJob(req, res) {
  try {
    const { jobId } = req.params;
    const job = await queueManager.retryJob(jobId);
    res.json({ success: true, job });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
}

export async function retryAll(req, res) {
  try {
    const result = await queueManager.retryAllFailed();
    res.json({ success: true, ...result });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function removeJob(req, res) {
  try {
    const { jobId } = req.params;
    const { reason } = req.body || {};
    const job = await queueManager.removeJobFromQueue(jobId, reason);
    res.json({ success: true, message: 'Job removed from queue', job });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
}

export async function removeCompanyFromQueue(req, res) {
  try {
    const { company } = req.body || {};
    if (!company || typeof company !== 'string') {
      return res.status(400).json({ success: false, error: 'Company is required' });
    }
    const result = await queueManager.removeCompanyFromQueue(company);
    res.json({ success: true, ...result });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
}

export async function verifyQueue(req, res) {
  try {
    const result = await queueManager.verifyQueuedJobs();
    res.json({ success: true, ...result });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function dismissFailed(req, res) {
  try {
    const { jobId } = req.params;
    const job = await queueManager.dismissFailedJob(jobId);
    res.json({ success: true, message: 'Job dismissed from failed list', job });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
}

export async function dismissAllFailed(req, res) {
  try {
    const result = await queueManager.dismissAllFailed();
    res.json({ success: true, ...result });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function queueFollowUps(req, res) {
  try {
    const result = await queueManager.queueAllFollowUps();
    res.json({ success: true, ...result });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
}

export default {
  getQueueStatus,
  startQueue,
  pauseQueue,
  retryJob,
  retryAll,
  removeJob,
  removeCompanyFromQueue,
  verifyQueue,
  dismissFailed,
  dismissAllFailed,
  restoreDebouncedJob,
};
