import React, { useEffect, useState } from 'react';
import { Button, message } from 'antd';
import {
  CalendarOutlined,
  BellOutlined,
  ReloadOutlined,
  LaptopOutlined,
  CheckCircleOutlined,
} from '@ant-design/icons';
import {
  PageContainer,
  PageHeader,
  KpiGrid,
  KpiCard,
  SectionCard,
} from '../components/ui/PageLayout';
import { CalendarView } from '../components/views/CalendarView';
import { JobsAPI, StatsAPI, QueueAPI } from '../services/api';
import { JobDetailModal } from '../components/JobDetailModal';
import { FollowUpModal } from '../components/FollowUpModal';
import { SendEmailModal } from '../components/SendEmailModal';
import { EditJobModal } from '../components/EditJobModal';

export function PlannerWorkspace({ onNavigateWorkspace }) {
  const [jobs, setJobs] = useState([]);
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(false);
  const [queueingFollowups, setQueueingFollowups] = useState(false);

  const [activeJob, setActiveJob] = useState(null);
  const [detailVisible, setDetailVisible] = useState(false);
  const [followUpVisible, setFollowUpVisible] = useState(false);
  const [sendEmailVisible, setSendEmailVisible] = useState(false);
  const [editVisible, setEditVisible] = useState(false);

  const fetchPlannerData = async () => {
    try {
      setLoading(true);
      const [jobsRes, statsRes] = await Promise.all([
        JobsAPI.getJobs({ page: 1, limit: 250, excludeSuppressed: true }),
        StatsAPI.getStats(),
      ]);
      setJobs(jobsRes.jobs || []);
      setStats(statsRes.stats || {});
    } catch (err) {
      message.error('Failed to load schedule data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPlannerData();
  }, []);

  const handleQueueDueFollowUps = async () => {
    try {
      setQueueingFollowups(true);
      const res = await QueueAPI.queueFollowUps();
      if (res.queuedCount > 0) {
        message.success(`Queued ${res.queuedCount} due follow-up email(s)!`);
      } else {
        message.info('No overdue or due follow-ups to queue right now.');
      }
      fetchPlannerData();
    } catch (err) {
      message.error(err.response?.data?.error || 'Failed to queue follow-ups');
    } finally {
      setQueueingFollowups(false);
    }
  };

  const followupsCount = stats.followupsScheduled || stats.followupsDue || 0;

  return (
    <PageContainer>
      <PageHeader
        eyebrow="SCHEDULE & FOLLOW-UP PLANNER"
        title="Outreach & Interview Calendar"
        badge={`${followupsCount} Scheduled`}
        subtitle="Track scheduled recruiter follow-ups, due dates, and upcoming interviews across your pipeline."
        actions={
          <>
            <Button icon={<ReloadOutlined />} onClick={fetchPlannerData} loading={loading}>
              Refresh
            </Button>
            <Button
              icon={<BellOutlined />}
              onClick={handleQueueDueFollowUps}
              loading={queueingFollowups}
            >
              Queue Due Follow-ups
            </Button>
            <Button
              type="primary"
              icon={<LaptopOutlined />}
              onClick={() => onNavigateWorkspace('jobs', 'pipeline')}
            >
              Open Jobs Pipeline
            </Button>
          </>
        }
      />

      <KpiGrid columns={3}>
        <KpiCard
          label="Scheduled Follow-ups"
          value={followupsCount}
          icon={<BellOutlined />}
          tone="warning"
          meta="Active follow-up dates on calendar"
        />
        <KpiCard
          label="Interviews Tracked"
          value={stats.interviews || 0}
          icon={<CalendarOutlined />}
          tone="info"
          meta="Opportunities in interview stage"
        />
        <KpiCard
          label="Recruiter Replies"
          value={stats.replies || 0}
          icon={<CheckCircleOutlined />}
          tone="success"
          meta="Active threads in CRM"
        />
      </KpiGrid>

      <SectionCard
        title="Monthly Schedule"
        subtitle="Click any scheduled event or upcoming item to inspect the opportunity or send a follow-up."
      >
        <CalendarView
          jobs={jobs}
          onJobClick={(job) => {
            setActiveJob(job);
            setDetailVisible(true);
          }}
        />
      </SectionCard>

      <JobDetailModal
        job={activeJob}
        visible={detailVisible}
        onClose={() => setDetailVisible(false)}
        onEdit={(job) => {
          setActiveJob(job);
          setDetailVisible(false);
          setEditVisible(true);
        }}
        onPreviewEmail={() => {
          setDetailVisible(false);
          setSendEmailVisible(true);
        }}
        onTriggerSendEmail={(job) => {
          setActiveJob(job);
          setDetailVisible(false);
          setSendEmailVisible(true);
        }}
        onTriggerFollowUp={(job) => {
          setActiveJob(job);
          setDetailVisible(false);
          setFollowUpVisible(true);
        }}
        onRefresh={fetchPlannerData}
      />

      <FollowUpModal
        visible={followUpVisible}
        job={activeJob}
        onClose={() => setFollowUpVisible(false)}
        onSuccess={fetchPlannerData}
      />

      <SendEmailModal
        visible={sendEmailVisible}
        job={activeJob}
        onClose={() => setSendEmailVisible(false)}
        onSuccess={fetchPlannerData}
      />

      <EditJobModal
        job={activeJob}
        visible={editVisible}
        onClose={() => setEditVisible(false)}
        onSaved={fetchPlannerData}
      />
    </PageContainer>
  );
}

export default PlannerWorkspace;

