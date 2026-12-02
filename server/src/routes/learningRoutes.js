import express from 'express';
import { z } from 'zod';
import { LearningRoadmap, LearningProgress } from '../models/Learning.js';
import { ensureLearningSeeded, importLearningRoadmaps } from '../services/learningImporter.js';

const router = express.Router();

const handle = (fn) => (req, res, next) => fn(req, res).catch((err) => {
  if (err instanceof z.ZodError) {
    return res.status(400).json({ success: false, error: err.errors.map((e) => `${e.path.join('.')}: ${e.message}`).join('; ') });
  }
  next(err);
});

const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Summary stats derived purely from saved progress. */
function computeSummary(roadmap, progressRows) {
  const byKey = new Map(progressRows.map((p) => [`${p.kind}:${p.itemId}`, p]));
  const status = (kind, id) => byKey.get(`${kind}:${id}`)?.status || 'not_started';
  const lessons = [...roadmap.lessons].sort((a, b) => a.week - b.week || a.order - b.order);
  const done = (l) => status('lesson', l.id) === 'completed';

  const completedLessons = lessons.filter(done).length;
  const completedMinutes = lessons.filter(done).reduce((n, l) => n + (l.estimatedMinutes || 0), 0);
  const nextLesson = lessons.find((l) => !done(l)) || null;
  const lastTouched = progressRows
    .filter((p) => p.kind === 'lesson' && p.status !== 'not_started')
    .sort((a, b) => b.updatedAt - a.updatedAt)[0];
  const inProgress = lastTouched && lastTouched.status !== 'completed' ? lastTouched.itemId : null;

  const modules = roadmap.modules.map((m) => {
    const ml = lessons.filter((l) => l.moduleId === m.id);
    const c = ml.filter(done).length;
    return { id: m.id, total: ml.length, completed: c, percent: ml.length ? Math.round((c / ml.length) * 100) : 0 };
  });

  const weeks = roadmap.weeks.map((w) => {
    const wl = lessons.filter((l) => l.week === w.week);
    return { week: w.week, total: wl.length, completed: wl.filter(done).length };
  });

  const milestones = roadmap.milestones.map((m) => {
    const needed = lessons.filter((l) => l.week <= m.afterWeek);
    return { id: m.id, reached: needed.length > 0 && needed.every(done) };
  });

  const projects = roadmap.projects.map((p) => ({ id: p.id, status: status('project', p.id) }));

  // Streak: consecutive days with activity, ending today or yesterday (rest days are allowed once a week)
  const days = new Set(progressRows.flatMap((p) => p.activityDays || []));
  let streak = 0;
  const cursor = new Date();
  if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let gap = 0;
  for (let i = 0; i < 400; i++) {
    if (days.has(dayKey(cursor))) {
      streak += 1;
      gap = 0;
    } else if (++gap > 1) break;
    cursor.setDate(cursor.getDate() - 1);
  }
  // A single skipped day mid-streak is a rest day, not a break.

  return {
    totalLessons: lessons.length,
    completedLessons,
    percent: lessons.length ? Math.round((completedLessons / lessons.length) * 100) : 0,
    completedHours: Math.round((completedMinutes / 60) * 10) / 10,
    totalHours: Math.round((lessons.reduce((n, l) => n + (l.estimatedMinutes || 0), 0) / 60) * 10) / 10,
    nextLessonId: nextLesson?.id || null,
    resumeLessonId: inProgress,
    modules,
    weeks,
    milestones,
    projects,
    completedProjects: projects.filter((p) => p.status === 'completed').length,
    streakDays: streak,
    activeToday: days.has(dayKey()),
  };
}

router.get('/roadmaps', handle(async (req, res) => {
  await ensureLearningSeeded();
  const roadmaps = await LearningRoadmap.find().select('slug title subtitle level goal durationWeeks dailyMinutes lessons modules weeks milestones projects').lean();
  const rows = await LearningProgress.find().lean();
  res.json({
    success: true,
    roadmaps: roadmaps.map((r) => ({
      slug: r.slug,
      title: r.title,
      subtitle: r.subtitle,
      level: r.level,
      durationWeeks: r.durationWeeks,
      summary: computeSummary(r, rows.filter((p) => p.roadmapSlug === r.slug)),
    })),
  });
}));

router.get('/roadmaps/:slug', handle(async (req, res) => {
  await ensureLearningSeeded();
  const roadmap = await LearningRoadmap.findOne({ slug: req.params.slug }).lean();
  if (!roadmap) return res.status(404).json({ success: false, error: 'Roadmap not found' });
  const rows = await LearningProgress.find({ roadmapSlug: roadmap.slug }).lean();
  const progress = {};
  rows.forEach((p) => {
    progress[`${p.kind}:${p.itemId}`] = { status: p.status, notes: p.notes, completedAt: p.completedAt, updatedAt: p.updatedAt };
  });
  res.json({ success: true, roadmap, progress, summary: computeSummary(roadmap, rows) });
}));

const progressBody = z.object({
  status: z.enum(['not_started', 'in_progress', 'completed', 'needs_review']).optional(),
  notes: z.string().max(10000).optional(),
});

router.put('/roadmaps/:slug/items/:kind/:itemId', handle(async (req, res) => {
  const { slug, kind, itemId } = req.params;
  if (!['lesson', 'project', 'week'].includes(kind)) {
    return res.status(400).json({ success: false, error: 'Invalid item kind' });
  }
  const body = progressBody.parse(req.body);
  const roadmap = await LearningRoadmap.findOne({ slug }).lean();
  if (!roadmap) return res.status(404).json({ success: false, error: 'Roadmap not found' });
  const exists =
    (kind === 'lesson' && roadmap.lessons.some((l) => l.id === itemId)) ||
    (kind === 'project' && roadmap.projects.some((p) => p.id === itemId)) ||
    (kind === 'week' && roadmap.weeks.some((w) => String(w.week) === itemId));
  if (!exists) return res.status(404).json({ success: false, error: 'Item not found in roadmap' });

  const doc =
    (await LearningProgress.findOne({ roadmapSlug: slug, kind, itemId })) ||
    new LearningProgress({ roadmapSlug: slug, kind, itemId });

  if (body.notes !== undefined) doc.notes = body.notes;
  if (body.status && body.status !== doc.status) {
    doc.status = body.status;
    if (body.status === 'in_progress' && !doc.startedAt) doc.startedAt = new Date();
    doc.completedAt = body.status === 'completed' ? new Date() : undefined;
  }
  const today = dayKey();
  if (body.status && body.status !== 'not_started' && !doc.activityDays.includes(today)) {
    doc.activityDays.push(today);
  }
  await doc.save();

  const rows = await LearningProgress.find({ roadmapSlug: slug }).lean();
  res.json({
    success: true,
    item: { status: doc.status, notes: doc.notes, completedAt: doc.completedAt, updatedAt: doc.updatedAt },
    summary: computeSummary(roadmap, rows),
  });
}));

// Re-read data/learning/*.json (e.g. after replacing the roadmap file). Progress is preserved.
router.post('/import', handle(async (req, res) => {
  const results = await importLearningRoadmaps();
  res.json({ success: true, imported: results });
}));

export default router;

