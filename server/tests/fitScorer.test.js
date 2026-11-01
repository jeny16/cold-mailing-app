import { describe, it, expect } from 'vitest';
import { calculateJobFit } from '../src/services/scoring/fitScorer.js';

describe('Job-Fit Scoring Engine', () => {
  it('should score high for a Full Stack React / Node.js remote opening', () => {
    const job = {
      company: 'Tech Prescient',
      role: 'Full Stack Developer — Node.js & React',
      remote: 'Remote only',
      techStack: 'Node.js; React.js; TypeScript; Express.js; MongoDB',
      experience: '1-3 years',
      location: 'India',
    };

    const { score, reasons } = calculateJobFit(job);

    expect(score).toBeGreaterThanOrEqual(80);
    expect(reasons.some((r) => r.includes('role relevance'))).toBe(true);
    expect(reasons.some((r) => r.includes('Core skills aligned'))).toBe(true);
    expect(reasons.some((r) => r.includes('Remote flexibility'))).toBe(true);
    expect(reasons.some((r) => r.includes('Experience level matches'))).toBe(true);
  });

  it('should score reasonably for moderate match with secondary technologies', () => {
    const job = {
      company: 'Cloud Corp',
      role: 'Software Engineer',
      remote: false,
      location: 'Ahmedabad',
      requirements: ['JavaScript', 'HTML', 'CSS', 'SQL', 'Git'],
      job: {
        experienceRequired: '0-2 years',
      },
    };

    const { score, reasons } = calculateJobFit(job);

    expect(score).toBeGreaterThanOrEqual(50);
    expect(reasons.some((r) => r.includes('Software development position'))).toBe(true);
    expect(reasons.some((r) => r.includes('Ahmedabad'))).toBe(true);
  });

  it('should handle completely unrelated roles gracefully with lower scores', () => {
    const job = {
      company: 'Data Analytics Inc',
      role: 'Sales Representative',
      location: 'London, UK',
      remote: false,
      requirements: ['Cold Calling', 'B2B Sales', 'CRM'],
      experience: '7+ years',
    };

    const { score, reasons } = calculateJobFit(job);

    expect(score).toBeLessThan(40);
  });
});
