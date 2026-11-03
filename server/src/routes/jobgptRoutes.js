import express from 'express';
import {
  getStatus,
  getTools,
  getCredits,
  searchJobs,
  matchJobs,
  importJobs,
  discoverRecruiters,
  calculateResumeScore,
  generateResume,
} from '../controllers/jobgptController.js';

const router = express.Router();

router.get('/status', getStatus);
router.get('/tools', getTools);
router.get('/credits', getCredits);
router.post('/search', searchJobs);
router.post('/match', matchJobs);
router.post('/import', importJobs);
router.post('/recruiters', discoverRecruiters);
router.post('/resume/score', calculateResumeScore);
router.post('/resume/generate', generateResume);

export default router;
