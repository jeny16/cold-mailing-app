import mongoose from 'mongoose';

/** Static roadmap content, imported from the JSON file (idempotent upsert by slug). */
const roadmapSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, index: true },
    schemaVersion: String,
    title: String,
    subtitle: String,
    description: String,
    level: String,
    goal: String,
    durationDays: Number,
    durationWeeks: Number,
    dailyMinutes: Number,
    studyDaysPerWeek: Number,
    totalPlannedHours: Number,
    schedule: mongoose.Schema.Types.Mixed,
    prerequisites: [String],
    completionDefinition: String,
    modules: [mongoose.Schema.Types.Mixed],
    weeks: [mongoose.Schema.Types.Mixed],
    lessons: [mongoose.Schema.Types.Mixed],
    projects: [mongoose.Schema.Types.Mixed],
    milestones: [mongoose.Schema.Types.Mixed],
    recommendedRules: mongoose.Schema.Types.Mixed,
    resourcesCatalog: [{ title: String, url: String }],
  },
  { timestamps: true }
);

/** Your progress: one row per lesson / project / week, written only when you change something. */
const progressSchema = new mongoose.Schema(
  {
    roadmapSlug: { type: String, required: true, index: true },
    kind: { type: String, enum: ['lesson', 'project', 'week'], required: true },
    itemId: { type: String, required: true },
    status: {
      type: String,
      enum: ['not_started', 'in_progress', 'completed', 'needs_review'],
      default: 'not_started',
    },
    notes: { type: String, default: '' },
    startedAt: Date,
    completedAt: Date,
    // Dates this item was touched, used for streaks (YYYY-MM-DD, local server time)
    activityDays: { type: [String], default: [] },
  },
  { timestamps: true }
);
progressSchema.index({ roadmapSlug: 1, kind: 1, itemId: 1 }, { unique: true });

export const LearningRoadmap = mongoose.model('LearningRoadmap', roadmapSchema);
export const LearningProgress = mongoose.model('LearningProgress', progressSchema);

