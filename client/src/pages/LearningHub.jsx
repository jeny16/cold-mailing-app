import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
  Collapse,
  Drawer,
  Empty,
  Input,
  Progress,
  Select,
  Spin,
  Tabs,
  Tag,
  Tooltip,
  message,
} from 'antd';
import {
  BookOutlined,
  CheckCircleFilled,
  ClockCircleOutlined,
  FireOutlined,
  PlayCircleOutlined,
  TrophyOutlined,
  RocketOutlined,
  LinkOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import {
  PageContainer,
  PageHeader,
  KpiGrid,
  KpiCard,
  SectionCard,
} from '../components/ui/PageLayout';
import { LearningAPI } from '../services/api';

const { TextArea } = Input;

const STATUS = {
  not_started: { label: 'Not started', color: 'default' },
  in_progress: { label: 'In progress', color: 'processing' },
  completed: { label: 'Completed', color: 'success' },
  needs_review: { label: 'Needs review', color: 'warning' },
};
const STATUS_OPTIONS = Object.entries(STATUS).map(([value, m]) => ({ value, label: m.label }));

const fmtMin = (m) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}` : `${m}m`);

export function LearningHub() {
  const [slug, setSlug] = useState(null);
  const [data, setData] = useState(null); // { roadmap, progress, summary }
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openLessonId, setOpenLessonId] = useState(null);
  const [savingId, setSavingId] = useState(null);

  const load = useCallback(async () => {
    try {
      setError('');
      let s = slug;
      if (!s) {
        const list = await LearningAPI.listRoadmaps();
        s = list.roadmaps?.[0]?.slug;
        if (!s) {
          setData(null);
          return;
        }
        setSlug(s);
      }
      setData(await LearningAPI.getRoadmap(s));
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load the learning roadmap');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  const lessonsById = useMemo(
    () => Object.fromEntries((data?.roadmap.lessons || []).map((l) => [l.id, l])),
    [data]
  );
  const modulesById = useMemo(
    () => Object.fromEntries((data?.roadmap.modules || []).map((m) => [m.id, m])),
    [data]
  );

  const statusOf = (kind, id) => data?.progress[`${kind}:${id}`]?.status || 'not_started';

  // Every change is saved immediately so you can stop and resume anywhere.
  const save = async (kind, itemId, patch) => {
    try {
      setSavingId(`${kind}:${itemId}`);
      const res = await LearningAPI.saveItem(slug, kind, itemId, patch);
      setData((prev) => ({
        ...prev,
        progress: { ...prev.progress, [`${kind}:${itemId}`]: res.item },
        summary: res.summary,
      }));
    } catch (err) {
      message.error(err.response?.data?.error || 'Failed to save progress');
    } finally {
      setSavingId(null);
    }
  };

  if (loading) {
    return (
      <PageContainer>
        <div style={{ display: 'grid', placeItems: 'center', padding: 80 }}>
          <Spin />
        </div>
      </PageContainer>
    );
  }

  if (error || !data) {
    return (
      <PageContainer>
        <PageHeader eyebrow="LEARNING HUB" title="Learning Hub" subtitle="Your guided roadmap and daily lessons." />
        <SectionCard>
          <Empty
            description={error || 'No roadmap found. Put a roadmap JSON in data/learning and run "npm run learning:import" in /server.'}
          >
            <Button icon={<ReloadOutlined />} onClick={load}>
              Retry
            </Button>
          </Empty>
        </SectionCard>
      </PageContainer>
    );
  }

  const { roadmap, summary } = data;
  const nextLesson = lessonsById[summary.nextLessonId];
  const resumeLesson = lessonsById[summary.resumeLessonId];
  const lessonsSorted = [...roadmap.lessons].sort((a, b) => a.week - b.week || a.order - b.order);

  const linksFor = (lesson) => {
    const mod = modulesById[lesson.moduleId];
    const catalog = roadmap.resourcesCatalog || [];
    return (lesson.resourceTitles || [])
      .map((t) => mod?.resourceLinks?.find((r) => r.title === t) || catalog.find((r) => r.title === t))
      .filter(Boolean);
  };

  const LessonCard = ({ heading, lesson, cta }) => (
    <SectionCard title={heading} subtitle={lesson ? `${modulesById[lesson.moduleId]?.title} · Week ${lesson.week}` : undefined}>
      {lesson ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <div style={{ fontSize: 18, fontWeight: 600, color: 'var(--text-primary)' }}>{lesson.title}</div>
            <div style={{ color: 'var(--text-muted)', marginTop: 4 }}>{lesson.objective}</div>
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            <strong>Today's coding task:</strong> {lesson.practicalExercise}
          </div>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <Button type="primary" icon={<PlayCircleOutlined />} onClick={() => setOpenLessonId(lesson.id)}>
              {cta}
            </Button>
            <Tag icon={<ClockCircleOutlined />} style={{ margin: 0 }}>
              {fmtMin(lesson.estimatedMinutes)}
            </Tag>
          </div>
        </div>
      ) : (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Nothing here yet." />
      )}
    </SectionCard>
  );

  const lessonRow = (l) => {
    const st = statusOf('lesson', l.id);
    return (
      <div
        key={l.id}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: '10px 4px',
          borderBottom: '1px solid var(--border)',
        }}
      >
        <Tooltip title={st === 'completed' ? 'Mark as not started' : 'Mark complete'}>
          <button
            type="button"
            aria-label="Toggle complete"
            disabled={savingId === `lesson:${l.id}`}
            onClick={() => save('lesson', l.id, { status: st === 'completed' ? 'not_started' : 'completed' })}
            style={{
              width: 24,
              height: 24,
              borderRadius: '50%',
              border: st === 'completed' ? 'none' : '2px solid var(--border-strong, #d0d5dd)',
              background: 'transparent',
              cursor: 'pointer',
              padding: 0,
              display: 'grid',
              placeItems: 'center',
              color: '#12b76a',
            }}
          >
            {st === 'completed' && <CheckCircleFilled style={{ fontSize: 24 }} />}
          </button>
        </Tooltip>
        <div style={{ flex: 1, minWidth: 0, cursor: 'pointer' }} onClick={() => setOpenLessonId(l.id)}>
          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
            {l.title}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            Week {l.week} · Lesson {l.order} · {fmtMin(l.estimatedMinutes)}
          </div>
        </div>
        {st !== 'not_started' && st !== 'completed' && (
          <Tag color={STATUS[st].color} style={{ margin: 0 }}>
            {STATUS[st].label}
          </Tag>
        )}
        <Button size="small" type="text" onClick={() => setOpenLessonId(l.id)}>
          Open
        </Button>
      </div>
    );
  };

  const modulesTab = (
    <Collapse
      ghost
      defaultActiveKey={[summary.modules.find((m) => m.completed < m.total)?.id].filter(Boolean)}
      items={roadmap.modules.map((m) => {
        const ms = summary.modules.find((x) => x.id === m.id);
        const weeks = roadmap.weeks.filter((w) => w.moduleId === m.id);
        return {
          key: m.id,
          label: (
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: 220 }}>
                <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                  {m.id.replace('M', 'Module ')} · {m.title}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Weeks {m.weeks[0]}–{m.weeks[m.weeks.length - 1]} · {ms.completed}/{ms.total} lessons
                </div>
              </div>
              <Progress percent={ms.percent} style={{ width: 160, margin: 0 }} size="small" />
            </div>
          ),
          children: (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ color: 'var(--text-secondary)', fontSize: 13 }}>{m.outcome}</div>
              {weeks.map((w) => (
                <div key={w.week}>
                  <div style={{ fontWeight: 600, margin: '8px 0 4px', color: 'var(--text-secondary)' }}>
                    Week {w.week} · {w.title}
                  </div>
                  {w.lessonIds.map((id) => lessonsById[id] && lessonRow(lessonsById[id]))}
                </div>
              ))}
            </div>
          ),
        };
      })}
    />
  );

  const projectsTab = (
    <div style={{ display: 'grid', gap: 16 }}>
      {roadmap.projects.map((p) => {
        const st = statusOf('project', p.id);
        return (
          <div key={p.id} style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: 16, color: 'var(--text-primary)' }}>{p.title}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Phase {p.phase}</div>
              </div>
              <Select
                value={st}
                style={{ width: 160 }}
                options={STATUS_OPTIONS}
                onChange={(v) => save('project', p.id, { status: v })}
                loading={savingId === `project:${p.id}`}
              />
            </div>
            <div style={{ color: 'var(--text-secondary)' }}>{p.description}</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
              <div>
                <strong style={{ fontSize: 13 }}>Deliverables</strong>
                <ul style={{ margin: '6px 0 0', paddingLeft: 18, color: 'var(--text-secondary)', fontSize: 13 }}>
                  {p.deliverables.map((d) => <li key={d}>{d}</li>)}
                </ul>
              </div>
              <div>
                <strong style={{ fontSize: 13 }}>Acceptance criteria</strong>
                <ul style={{ margin: '6px 0 0', paddingLeft: 18, color: 'var(--text-secondary)', fontSize: 13 }}>
                  {p.acceptanceCriteria.map((d) => <li key={d}>{d}</li>)}
                </ul>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );

  const achievementsTab = (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
      {roadmap.milestones.map((m) => {
        const reached = summary.milestones.find((x) => x.id === m.id)?.reached;
        return (
          <div
            key={m.id}
            style={{
              border: '1px solid var(--border)',
              borderRadius: 12,
              padding: 20,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              opacity: reached ? 1 : 0.7,
              background: reached ? 'var(--surface-subtle)' : 'var(--surface)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <TrophyOutlined style={{ color: reached ? '#f79009' : 'var(--text-subtle)', fontSize: 20 }} />
              <strong style={{ color: 'var(--text-primary)' }}>{m.title}</strong>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Unlocks after finishing all lessons through week {m.afterWeek}
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{m.evidence}</div>
            <Tag color={reached ? 'success' : 'default'} style={{ margin: 0, alignSelf: 'flex-start' }}>
              {reached ? 'Reached' : 'Locked'}
            </Tag>
          </div>
        );
      })}
    </div>
  );

  return (
    <PageContainer>
      <PageHeader
        eyebrow="LEARNING HUB"
        title={roadmap.title}
        badge={`${summary.percent}% complete`}
        subtitle={`${roadmap.level} · ${roadmap.durationWeeks} weeks · ${roadmap.studyDaysPerWeek} days a week · ${fmtMin(roadmap.dailyMinutes)} per day`}
      />

      <KpiGrid columns={4}>
        <KpiCard label="Overall Progress" value={`${summary.percent}%`} icon={<BookOutlined />} tone="brand" meta={`${summary.completedLessons}/${summary.totalLessons} lessons`} />
        <KpiCard label="Study Hours" value={`${summary.completedHours}`} icon={<ClockCircleOutlined />} tone="info" meta={`of ${summary.totalHours}h planned`} />
        <KpiCard label="Day Streak" value={summary.streakDays} icon={<FireOutlined />} tone="warning" meta={summary.activeToday ? 'Active today' : 'No activity today'} />
        <KpiCard label="Projects Done" value={`${summary.completedProjects}/${roadmap.projects.length}`} icon={<RocketOutlined />} tone="success" meta="Portfolio builds" />
      </KpiGrid>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 20 }}>
        {resumeLesson && resumeLesson.id !== nextLesson?.id && (
          <LessonCard heading="Continue Learning" lesson={resumeLesson} cta="Resume lesson" />
        )}
        <LessonCard
          heading="Today's Learning"
          lesson={nextLesson}
          cta={statusOf('lesson', nextLesson?.id) === 'in_progress' ? 'Resume lesson' : 'Start lesson'}
        />
      </div>

      <SectionCard>
        <Tabs
          items={[
            { key: 'modules', label: 'Modules & Lessons', children: modulesTab },
            { key: 'projects', label: `Projects (${roadmap.projects.length})`, children: projectsTab },
            { key: 'achievements', label: 'Achievements', children: achievementsTab },
          ]}
        />
      </SectionCard>

      <LessonDrawer
        lesson={lessonsById[openLessonId]}
        module={modulesById[lessonsById[openLessonId]?.moduleId]}
        item={data.progress[`lesson:${openLessonId}`]}
        links={openLessonId ? linksFor(lessonsById[openLessonId]) : []}
        saving={savingId === `lesson:${openLessonId}`}
        onClose={() => setOpenLessonId(null)}
        onSave={(patch) => save('lesson', openLessonId, patch)}
        onNext={() => {
          const i = lessonsSorted.findIndex((l) => l.id === openLessonId);
          const n = lessonsSorted[i + 1];
          if (n) setOpenLessonId(n.id);
        }}
      />
    </PageContainer>
  );
}

function LessonDrawer({ lesson, module, item, links, saving, onClose, onSave, onNext }) {
  const [notes, setNotes] = useState('');

  useEffect(() => {
    setNotes(item?.notes || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson?.id]);

  const status = item?.status || 'not_started';

  return (
    <Drawer open={!!lesson} onClose={onClose} width={560} destroyOnClose title={lesson?.title}>
      {lesson && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {module?.title} · Week {lesson.week} · Lesson {lesson.order} · {fmtMin(lesson.estimatedMinutes)}
          </div>

          <div>
            <div style={{ fontWeight: 600, marginBottom: 6 }}>Status</div>
            <Select
              value={status}
              options={STATUS_OPTIONS}
              style={{ width: 200 }}
              loading={saving}
              onChange={(v) => onSave({ status: v })}
            />
          </div>

          <Section title="Learning objective">{lesson.objective}</Section>

          <Section title="Theory topics">
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {lesson.theoryTopics.map((t) => <li key={t}>{t}</li>)}
            </ul>
          </Section>

          <Section title="Practical coding exercise">{lesson.practicalExercise}</Section>

          {links.length > 0 && (
            <Section title="Documentation">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {links.map((l) => (
                  <a key={l.url} href={l.url} target="_blank" rel="noreferrer">
                    <LinkOutlined /> {l.title}
                  </a>
                ))}
              </div>
            </Section>
          )}

          <Section title="Completion criteria">
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {lesson.completionCriteria.map((c) => <li key={c}>{c}</li>)}
            </ul>
          </Section>

          <div>
            <div style={{ fontWeight: 600, marginBottom: 6 }}>My notes & open questions</div>
            <TextArea
              rows={5}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              onBlur={() => notes !== (item?.notes || '') && onSave({ notes })}
              placeholder="Key takeaway, questions, links... (saved when you click away)"
            />
          </div>

          <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
            {status !== 'completed' ? (
              <Button type="primary" icon={<CheckCircleFilled />} loading={saving} onClick={() => onSave({ status: 'completed', notes })}>
                Mark complete
              </Button>
            ) : (
              <Button onClick={() => onSave({ status: 'needs_review' })}>Flag for review</Button>
            )}
            <Button onClick={onNext}>Next lesson</Button>
          </div>
        </div>
      )}
    </Drawer>
  );
}

function Section({ title, children }) {
  return (
    <div>
      <div style={{ fontWeight: 600, marginBottom: 6, color: 'var(--text-primary)' }}>{title}</div>
      <div style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.6 }}>{children}</div>
    </div>
  );
}

export default LearningHub;

