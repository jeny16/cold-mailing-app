import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  isJobGPTConfigured,
  getAuthorizationHeader,
} from '../src/services/jobgpt/jobgptClient.js';
import {
  mapJobGPTJobToLocal,
  mapJobGPTResults,
} from '../src/services/jobgpt/jobgptMapper.js';
import {
  validateSearchQuery,
  validateMappedJob,
} from '../src/services/jobgpt/jobgptValidator.js';
import { jobgptService } from '../src/services/jobgpt/jobgptService.js';
import { Job } from '../src/models/Job.js';

describe('JobGPT MCP Configuration & Auth', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  it('detects unconfigured state when JOBGPT_API_KEY is empty', () => {
    delete process.env.JOBGPT_API_KEY;
    const config = isJobGPTConfigured();
    expect(config.configured).toBe(false);
    expect(config.hasKey).toBe(false);
  });

  it('detects configured state when JOBGPT_API_KEY is set', () => {
    process.env.JOBGPT_API_KEY = 'mcp_test_secret_12345';
    const config = isJobGPTConfigured();
    expect(config.configured).toBe(true);
    expect(config.hasKey).toBe(true);
    expect(config.keyPrefix).toBe('mcp_...');
  });

  it('formats Bearer authorization header appropriately', () => {
    process.env.JOBGPT_API_KEY = 'mcp_test_key_abc';
    delete process.env.JOBGPT_AUTH_HEADER;
    expect(getAuthorizationHeader()).toBe('Bearer mcp_test_key_abc');

    // With explicit Bearer prefix in key
    process.env.JOBGPT_API_KEY = 'Bearer mcp_test_key_xyz';
    expect(getAuthorizationHeader()).toBe('Bearer mcp_test_key_xyz');

    // With custom JOBGPT_AUTH_HEADER
    process.env.JOBGPT_AUTH_HEADER = 'CustomAuth mcp_token_999';
    expect(getAuthorizationHeader()).toBe('CustomAuth mcp_token_999');
  });
});

describe('JobGPT Result Mapping & Fit Scoring', () => {
  it('maps raw JobGPT job into local CRM Job model correctly', () => {
    const rawJob = {
      id: 'jobgpt_101',
      title: 'Full Stack MERN Developer',
      company: 'Nova Innovations',
      location: 'Ahmedabad, Gujarat',
      remote: false,
      skills: ['React', 'Node.js', 'Express', 'MongoDB'],
      requirements: ['1-3 years experience in web apps', 'REST API design'],
      description: 'Building modern dashboard and transactional web apps.',
      url: 'https://novainnovations.com/careers/mern-dev',
      recruiter: {
        name: 'Priya Sharma',
        title: 'Tech Recruiter',
        email: 'priya@novainnovations.com',
      },
    };

    const localJob = mapJobGPTJobToLocal(rawJob);

    expect(localJob).toBeDefined();
    expect(localJob.source).toBe('jobgpt');
    expect(localJob.externalJobId).toBe('jobgpt_101');
    expect(localJob.company).toBe('Nova Innovations');
    expect(localJob.role).toBe('Full Stack MERN Developer');
    expect(localJob.location).toBe('Ahmedabad, Gujarat');
    expect(localJob.status).toBe('NEW');
    expect(localJob.applicationStatus).toBe('NOT_APPLIED');
    expect(localJob.emailStatus).toBe('DRAFT');
    expect(localJob.contact.hrName).toBe('Priya Sharma');
    expect(localJob.contact.email).toBe('priya@novainnovations.com');

    // Fit score should be calculated and match MERN profile high
    expect(localJob.jobFitScore).toBeGreaterThanOrEqual(60);
    expect(localJob.jobFitReasons.length).toBeGreaterThan(0);

    // Email draft should be pre-generated
    expect(localJob.email.subject).toContain('Full Stack MERN Developer');
    expect(localJob.email.status).toBe('not_sent');
  });

  it('maps an array of results or nested results object', () => {
    const list = [
      { id: '1', title: 'React Developer', company: 'Alpha Inc' },
      { id: '2', title: 'Node.js Developer', company: 'Beta Corp' },
    ];
    const mapped = mapJobGPTResults(list);
    expect(mapped.length).toBe(2);
    expect(mapped[0].company).toBe('Alpha Inc');
    expect(mapped[1].company).toBe('Beta Corp');

    // Handles { jobs: [...] } wrapper
    const wrapped = mapJobGPTResults({ jobs: list });
    expect(wrapped.length).toBe(2);
  });
});

describe('JobGPT Input & Query Validators', () => {
  it('validates search query parameters', () => {
    const valid = validateSearchQuery({
      query: 'React Developer',
      location: 'Ahmedabad',
      limit: 15,
    });
    expect(valid.query).toBe('React Developer');
    expect(valid.location).toBe('Ahmedabad');
    expect(valid.limit).toBe(15);
  });

  it('validates mapped job object integrity', () => {
    expect(validateMappedJob(null).valid).toBe(false);
    expect(validateMappedJob({}).valid).toBe(false);
    expect(validateMappedJob({ company: 'Test' }).valid).toBe(false);
    expect(validateMappedJob({ company: 'Test', role: 'Dev' }).valid).toBe(true);
  });
});

describe('JobGPT Service Workflow Safeguards', () => {
  it('returns connection status with local statistics', async () => {
    const status = await jobgptService.getStatus();
    expect(status).toHaveProperty('connected');
    expect(status).toHaveProperty('configured');
    expect(status).toHaveProperty('stats');
    expect(status.stats).toHaveProperty('importedCount');
  });

  it('never imports empty job list', async () => {
    const res = await jobgptService.importJobs([]);
    expect(res.importedCount).toBe(0);
    expect(res.duplicateCount).toBe(0);
  });
});
