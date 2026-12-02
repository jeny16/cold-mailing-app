import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// ---------- Auth (owner session token) ----------
const TOKEN_KEY = 'jenyos-auth-token';
export const AUTH_EXPIRED_EVENT = 'jenyos:auth-expired';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => localStorage.setItem(TOKEN_KEY, t);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const isLogin = err.config?.url?.includes('/auth/login');
    if (err.response?.status === 401 && !isLogin) {
      clearToken();
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    }
    return Promise.reject(err);
  }
);

export const AuthAPI = {
  login: (email, password) => api.post('/auth/login', { email, password }).then((res) => res.data),
  me: () => api.get('/auth/me').then((res) => res.data),
};

export const FreelanceAPI = {
  list: () => api.get('/freelance/projects').then((res) => res.data),
  create: (data) => api.post('/freelance/projects', data).then((res) => res.data),
  update: (id, data) => api.patch(`/freelance/projects/${id}`, data).then((res) => res.data),
  remove: (id) => api.delete(`/freelance/projects/${id}`).then((res) => res.data),
  addCredential: (id, data) => api.post(`/freelance/projects/${id}/credentials`, data).then((res) => res.data),
  updateCredential: (id, credId, data) =>
    api.patch(`/freelance/projects/${id}/credentials/${credId}`, data).then((res) => res.data),
  removeCredential: (id, credId) =>
    api.delete(`/freelance/projects/${id}/credentials/${credId}`).then((res) => res.data),
  revealCredential: (id, credId) =>
    api.post(`/freelance/projects/${id}/credentials/${credId}/reveal`).then((res) => res.data),
};

export const LearningAPI = {
  listRoadmaps: () => api.get('/learning/roadmaps').then((res) => res.data),
  getRoadmap: (slug) => api.get(`/learning/roadmaps/${slug}`).then((res) => res.data),
  saveItem: (slug, kind, itemId, data) =>
    api.put(`/learning/roadmaps/${slug}/items/${kind}/${itemId}`, data).then((res) => res.data),
};

export const FinanceAPI = {
  list: () => api.get('/finance/entries').then((res) => res.data),
  create: (data) => api.post('/finance/entries', data).then((res) => res.data),
  update: (id, data) => api.patch(`/finance/entries/${id}`, data).then((res) => res.data),
  remove: (id) => api.delete(`/finance/entries/${id}`).then((res) => res.data),
};

export const SensorAPI = {
  live: (minutes = 15) => api.get('/poc-sensor/live', { params: { minutes } }).then((res) => res.data),
  batches: () => api.get('/poc-sensor/batches').then((res) => res.data),
  batch: (id) => api.get(`/poc-sensor/batches/${encodeURIComponent(id)}`).then((res) => res.data),
  startBatch: (data) => api.post('/poc-sensor/batches', data).then((res) => res.data),
  stopBatch: (id) => api.post(`/poc-sensor/batches/${encodeURIComponent(id)}/stop`).then((res) => res.data),
  deleteBatch: (id) => api.delete(`/poc-sensor/batches/${encodeURIComponent(id)}`).then((res) => res.data),
  seedDemo: () => api.post('/poc-sensor/demo/seed').then((res) => res.data),
  startDemoLive: () => api.post('/poc-sensor/demo/live/start').then((res) => res.data),
  stopDemoLive: () => api.post('/poc-sensor/demo/live/stop').then((res) => res.data),
  clearDemo: () => api.delete('/poc-sensor/demo').then((res) => res.data),
};

export const StatsAPI = {
  getStats: () => api.get('/stats').then((res) => res.data),
};

export const JobsAPI = {
  getJobs: (params) => api.get('/jobs', { params }).then((res) => res.data),
  getJobById: (id) => api.get(`/jobs/${id}`).then((res) => res.data),
  createJob: (data) => api.post('/jobs', data).then((res) => res.data),
  updateJob: (id, data) => api.patch(`/jobs/${id}`, data).then((res) => res.data),
  deleteJob: (id) => api.delete(`/jobs/${id}`).then((res) => res.data),
  sendSingleEmail: (id) => api.post(`/jobs/${id}/send-email`).then((res) => res.data),
  copyWhatsApp: (id) => api.post(`/jobs/${id}/whatsapp-copy`).then((res) => res.data),
  markWhatsAppSent: (id, data = {}) => api.post(`/jobs/${id}/whatsapp-send`, data).then((res) => res.data),
  scheduleFollowUp: (id, data) => api.post(`/jobs/${id}/follow-up`, data).then((res) => res.data),
  addActivity: (id, data) => api.post(`/jobs/${id}/activity`, data).then((res) => res.data),
  updateStatus: (id, status, notes = '') => api.patch(`/jobs/${id}/status`, { status, notes }).then((res) => res.data),
  approveJob: (id) => api.post(`/jobs/${id}/approve`).then((res) => res.data),
  skipJob: (id) => api.post(`/jobs/${id}/skip`).then((res) => res.data),
  batchApprove: (ids) => api.post('/jobs/batch-approve', { ids }).then((res) => res.data),
  batchSkip: (ids) => api.post('/jobs/batch-skip', { ids }).then((res) => res.data),
  batchDelete: (ids) => api.post('/jobs/batch-delete', { ids }).then((res) => res.data),
  previewEmail: (id) => api.get(`/jobs/${id}/preview-email`).then((res) => res.data),
  cleanupDuplicates: () => api.post('/jobs/cleanup-duplicates').then((res) => res.data),
  getDuplicateStats: () => api.get('/jobs/duplicate-stats').then((res) => res.data),
  markBounced: (id, data = {}) => api.post(`/jobs/${id}/mark-bounced`, data).then((res) => res.data),
  markNoRequirement: (id, notes = '') => api.post(`/jobs/${id}/no-requirement`, { notes }).then((res) => res.data),
  sendFollowUp: (id, data = {}) => api.post(`/jobs/${id}/send-followup`, data).then((res) => res.data),
  applyFollowUpPlan: () => api.post('/jobs/apply-followup-plan').then((res) => res.data),
};


export const QueueAPI = {
  getStatus: () => api.get('/queue').then((res) => res.data),
  startQueue: () => api.post('/queue/start').then((res) => res.data),
  pauseQueue: () => api.post('/queue/pause').then((res) => res.data),
  retryJob: (jobId) => api.post(`/queue/retry/${jobId}`).then((res) => res.data),
  retryAll: () => api.post('/queue/retry-all').then((res) => res.data),
  removeFromQueue: (jobId, reason) => api.post(`/queue/remove/${jobId}`, { reason }).then((res) => res.data),
  removeCompanyFromQueue: (company) => api.post('/queue/remove-company', { company }).then((res) => res.data),
  verifyQueue: () => api.post('/queue/verify').then((res) => res.data),
  dismissFailed: (jobId) => api.post(`/queue/dismiss/${jobId}`).then((res) => res.data),
  dismissAllFailed: () => api.post('/queue/dismiss-all-failed').then((res) => res.data),
  restoreDebounced: (jobId) => api.post(`/queue/restore/${jobId}`).then((res) => res.data),
  queueFollowUps: () => api.post('/queue/queue-followups').then((res) => res.data),
};


export const EmailsAPI = {
  getEmails: (params) => api.get('/emails', { params }).then((res) => res.data),
  getEmailById: (id) => api.get(`/emails/${id}`).then((res) => res.data),
  sendTestEmail: (data) => api.post('/emails/test', data).then((res) => res.data),
  checkReplies: () => api.post('/emails/check-replies').then((res) => res.data),
  simulateReply: (data = {}) => api.post('/emails/simulate-reply', data).then((res) => res.data),
  simulateBounce: (data = {}) => api.post('/emails/simulate-bounce', data).then((res) => res.data),
  markBounced: (data) => api.post('/emails/mark-bounced', data).then((res) => res.data),
  validateAddress: (data) => api.post('/emails/validate-address', data).then((res) => res.data),
  testImap: (data = {}) => api.post('/emails/test-imap', data).then((res) => res.data),
  getImapStatus: () => api.get('/emails/imap-status').then((res) => res.data),
};

export const SettingsAPI = {
  getSettings: () => api.get('/settings').then((res) => res.data),
  updateSettings: (data) => api.patch('/settings', data).then((res) => res.data),
  uploadResume: (formData) =>
    api
      .post('/settings/resume', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((res) => res.data),
};

export const ImportAPI = {
  uploadFile: (formData, { skipDuplicates = false } = {}) =>
    api
      .post('/imports/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        params: { skipDuplicates },
      })
      .then((res) => res.data),
  directImport: (data, { skipDuplicates = false } = {}) =>
    api
      .post('/imports/direct', data, {
        params: { skipDuplicates },
      })
      .then((res) => res.data),
  getImports: (params) => api.get('/imports', { params }).then((res) => res.data),
};

export const JobGPTAPI = {
  getStatus: () => api.get('/jobgpt/status').then((res) => res.data),
  getTools: () => api.get('/jobgpt/tools').then((res) => res.data),
  getCredits: () => api.get('/jobgpt/credits').then((res) => res.data),
  searchJobs: (data) => api.post('/jobgpt/search', data).then((res) => res.data),
  matchJobs: (data = {}) => api.post('/jobgpt/match', data).then((res) => res.data),
  importJobs: (jobs) => api.post('/jobgpt/import', { jobs }).then((res) => res.data),
  discoverRecruiters: (jobId) => api.post('/jobgpt/recruiters', { jobId }).then((res) => res.data),
  calculateResumeScore: (jobId) => api.post('/jobgpt/resume/score', { jobId }).then((res) => res.data),
  generateResume: (jobId) => api.post('/jobgpt/resume/generate', { jobId }).then((res) => res.data),
};

export const PdfAPI = {
  getPdfInfo: (path) => api.get('/pdf/info', { params: { path } }).then((res) => res.data),
  editPdf: (data) => api.post('/pdf/edit', data).then((res) => res.data),
  getDownloadUrl: (path) => `/api/pdf/download?path=${encodeURIComponent(path)}`,
  // Authenticated download (plain links can't carry the Authorization header)
  download: async (path) => {
    const res = await api.get('/pdf/download', { params: { path }, responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = String(path).split('/').pop() || 'document.pdf';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  },
};

export default api;


