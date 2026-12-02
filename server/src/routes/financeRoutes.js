import express from 'express';
import { z } from 'zod';
import { IncomeEntry } from '../models/IncomeEntry.js';

const router = express.Router();

const dateField = z
  .union([z.string(), z.null()])
  .optional()
  .transform((v) => (v ? new Date(v) : v === null || v === '' ? null : undefined))
  .refine((d) => d === undefined || d === null || !Number.isNaN(d.getTime()), 'Invalid date');

const entrySchema = z.object({
  project: z.string().trim().min(1).max(200),
  client: z.string().trim().max(160).optional(),
  amount: z.coerce.number().min(0),
  receivedAt: dateField,
  dateNote: z.string().trim().max(80).optional(),
  notes: z.string().max(2000).optional(),
});

const strip = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

const handle = (fn) => (req, res, next) => fn(req, res).catch((err) => {
  if (err instanceof z.ZodError) {
    return res.status(400).json({ success: false, error: err.errors.map((e) => `${e.path.join('.')}: ${e.message}`).join('; ') });
  }
  if (err.name === 'CastError') return res.status(404).json({ success: false, error: 'Not found' });
  next(err);
});

router.get('/entries', handle(async (req, res) => {
  const entries = await IncomeEntry.find().lean();
  // Newest first; undated entries last
  entries.sort((a, b) => {
    if (a.receivedAt && b.receivedAt) return new Date(b.receivedAt) - new Date(a.receivedAt);
    if (a.receivedAt) return -1;
    if (b.receivedAt) return 1;
    return new Date(b.createdAt) - new Date(a.createdAt);
  });
  res.json({ success: true, entries });
}));

router.post('/entries', handle(async (req, res) => {
  const entry = await IncomeEntry.create(strip(entrySchema.parse(req.body)));
  res.status(201).json({ success: true, entry });
}));

router.patch('/entries/:id', handle(async (req, res) => {
  const data = strip(entrySchema.partial().parse(req.body));
  const entry = await IncomeEntry.findByIdAndUpdate(req.params.id, data, { new: true, runValidators: true });
  if (!entry) return res.status(404).json({ success: false, error: 'Entry not found' });
  res.json({ success: true, entry });
}));

router.delete('/entries/:id', handle(async (req, res) => {
  const entry = await IncomeEntry.findByIdAndDelete(req.params.id);
  if (!entry) return res.status(404).json({ success: false, error: 'Entry not found' });
  res.json({ success: true });
}));

export default router;

