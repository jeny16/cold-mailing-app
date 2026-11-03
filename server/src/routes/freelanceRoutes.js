import express from 'express';
import { z } from 'zod';
import { FreelanceProject } from '../models/FreelanceProject.js';
import { encryptSecret, decryptSecret } from '../utils/security.js';

const router = express.Router();

const optDate = z
  .union([z.string(), z.null()])
  .optional()
  .transform((v) => (v ? new Date(v) : v === null || v === '' ? null : undefined));

const projectSchema = z.object({
  name: z.string().trim().min(1).max(160),
  client: z.string().trim().max(160).optional(),
  clientEmail: z.string().trim().max(200).optional(),
  status: z.enum(['PROPOSAL', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED']).optional(),
  budget: z.coerce.number().min(0).optional(),
  currency: z.string().trim().max(8).optional(),
  startDate: optDate,
  dueDate: optDate,
  repoUrl: z.string().trim().max(500).optional(),
  liveUrl: z.string().trim().max(500).optional(),
  notes: z.string().max(5000).optional(),
});

const credentialSchema = z.object({
  label: z.string().trim().min(1).max(120),
  category: z.enum(['LOGIN', 'HOSTING', 'DATABASE', 'API_KEY', 'REPO', 'DOMAIN', 'OTHER']).optional(),
  url: z.string().trim().max(500).optional(),
  username: z.string().trim().max(200).optional(),
  secret: z.string().max(5000).optional(),
  notes: z.string().max(2000).optional(),
});

const strip = (obj) => Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));

/** Never leak ciphertext: expose only whether a secret exists. */
function serialize(doc) {
  const o = doc.toObject();
  o.credentials = (o.credentials || []).map(({ secretEnc, ...c }) => ({ ...c, hasSecret: !!secretEnc }));
  return o;
}

const handle = (fn) => (req, res, next) => fn(req, res).catch((err) => {
  if (err instanceof z.ZodError) {
    return res.status(400).json({ success: false, error: err.errors.map((e) => `${e.path.join('.')}: ${e.message}`).join('; ') });
  }
  if (err.name === 'CastError') return res.status(404).json({ success: false, error: 'Not found' });
  next(err);
});

router.get('/projects', handle(async (req, res) => {
  const projects = await FreelanceProject.find().sort({ updatedAt: -1 });
  res.json({ success: true, projects: projects.map(serialize) });
}));

router.post('/projects', handle(async (req, res) => {
  const data = strip(projectSchema.parse(req.body));
  const project = await FreelanceProject.create(data);
  res.status(201).json({ success: true, project: serialize(project) });
}));

router.patch('/projects/:id', handle(async (req, res) => {
  const data = strip(projectSchema.partial().parse(req.body));
  const project = await FreelanceProject.findByIdAndUpdate(req.params.id, data, { new: true, runValidators: true });
  if (!project) return res.status(404).json({ success: false, error: 'Project not found' });
  res.json({ success: true, project: serialize(project) });
}));

router.delete('/projects/:id', handle(async (req, res) => {
  const project = await FreelanceProject.findByIdAndDelete(req.params.id);
  if (!project) return res.status(404).json({ success: false, error: 'Project not found' });
  res.json({ success: true });
}));

// ----- Credentials vault -----
router.post('/projects/:id/credentials', handle(async (req, res) => {
  const { secret, ...rest } = credentialSchema.parse(req.body);
  const project = await FreelanceProject.findById(req.params.id);
  if (!project) return res.status(404).json({ success: false, error: 'Project not found' });
  project.credentials.push({ ...strip(rest), secretEnc: encryptSecret(secret) });
  await project.save();
  res.status(201).json({ success: true, project: serialize(project) });
}));

router.patch('/projects/:id/credentials/:credId', handle(async (req, res) => {
  const { secret, ...rest } = credentialSchema.partial().parse(req.body);
  const project = await FreelanceProject.findById(req.params.id);
  const cred = project?.credentials.id(req.params.credId);
  if (!cred) return res.status(404).json({ success: false, error: 'Credential not found' });
  cred.set(strip(rest));
  // Only re-encrypt when a new secret is supplied; empty/undefined keeps the existing one.
  if (secret) cred.secretEnc = encryptSecret(secret);
  await project.save();
  res.json({ success: true, project: serialize(project) });
}));

router.delete('/projects/:id/credentials/:credId', handle(async (req, res) => {
  const project = await FreelanceProject.findById(req.params.id);
  const cred = project?.credentials.id(req.params.credId);
  if (!cred) return res.status(404).json({ success: false, error: 'Credential not found' });
  cred.deleteOne();
  await project.save();
  res.json({ success: true, project: serialize(project) });
}));

router.post('/projects/:id/credentials/:credId/reveal', handle(async (req, res) => {
  const project = await FreelanceProject.findById(req.params.id);
  const cred = project?.credentials.id(req.params.credId);
  if (!cred) return res.status(404).json({ success: false, error: 'Credential not found' });
  res.set('Cache-Control', 'no-store');
  res.json({ success: true, secret: decryptSecret(cred.secretEnc) });
}));

export default router;

