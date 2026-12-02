import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { LearningRoadmap } from '../models/Learning.js';
import logger from '../config/logger.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const LEARNING_DATA_DIR = path.resolve(__dirname, '../../../data/learning');

/** Upsert every roadmap JSON found in /data/learning. Safe to run repeatedly; never touches progress. */
export async function importLearningRoadmaps() {
  if (!fs.existsSync(LEARNING_DATA_DIR)) return [];
  const results = [];
  for (const file of fs.readdirSync(LEARNING_DATA_DIR).filter((f) => f.endsWith('.json'))) {
    const raw = JSON.parse(fs.readFileSync(path.join(LEARNING_DATA_DIR, file), 'utf8'));
    const r = raw.roadmap;
    if (!r?.slug || !Array.isArray(r.lessons)) {
      logger.warn({ file }, '[Learning] Skipped file: not a roadmap document');
      continue;
    }
    // Progress lives in its own collection, so drop the template's embedded counters.
    const { id, progress, ...content } = r;
    await LearningRoadmap.updateOne(
      { slug: r.slug },
      { $set: { ...content, schemaVersion: raw.schemaVersion, resourcesCatalog: raw.resourcesCatalog || [] } },
      { upsert: true }
    );
    results.push({ slug: r.slug, lessons: r.lessons.length, modules: r.modules.length, projects: r.projects.length });
  }
  return results;
}

export async function ensureLearningSeeded() {
  if ((await LearningRoadmap.estimatedDocumentCount()) === 0) {
    const res = await importLearningRoadmaps();
    if (res.length) logger.info({ res }, '[Learning] Seeded roadmaps from data/learning');
  }
}

