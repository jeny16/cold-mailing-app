import { z } from 'zod';

export const SearchJobsSchema = z.object({
  query: z.string().optional().default(''),
  title: z.string().optional().default(''),
  location: z.string().optional().default(''),
  experience: z.union([z.string(), z.number()]).optional(),
  limit: z.number().int().min(1).max(100).optional().default(20),
  offset: z.number().int().min(0).optional().default(0),
});

export const MatchJobsSchema = z.object({
  limit: z.number().int().min(1).max(50).optional().default(15),
});

export const GetJobSchema = z.object({
  jobId: z.string().min(1, 'jobId is required'),
});

export const JobUrlSchema = z.object({
  url: z.string().url('A valid job posting URL is required'),
});

export const ResumeJobSchema = z.object({
  jobId: z.union([z.string(), z.number()]).optional(),
  resumeText: z.string().optional(),
  jobDescription: z.string().optional(),
});

/**
 * Validates and normalizes parameters for search_jobs.
 */
export function validateSearchQuery(input = {}) {
  return SearchJobsSchema.parse(input);
}

/**
 * Validates raw mapped JobGPT job records.
 */
export function validateMappedJob(job) {
  if (!job || typeof job !== 'object') {
    return { valid: false, error: 'Job record must be an object' };
  }
  if (!job.company || typeof job.company !== 'string' || !job.company.trim()) {
    return { valid: false, error: 'Job must have a company name' };
  }
  if (!job.role || typeof job.role !== 'string' || !job.role.trim()) {
    return { valid: false, error: 'Job must have a role title' };
  }
  return { valid: true };
}
