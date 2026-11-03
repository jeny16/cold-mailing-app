import React, { useEffect, useState } from 'react';
import {
  Row,
  Col,
  Button,
  Progress,
  Tag,
  Typography,
  Tooltip,
  message,
  Empty,
} from 'antd';
import {
  LaptopOutlined,
  BellOutlined,
  SendOutlined,
  CheckCircleOutlined,
  PlayCircleOutlined,
  PauseCircleOutlined,
  ThunderboltOutlined,
  SyncOutlined,
  ArrowRightOutlined,
  FilePdfOutlined,
  ProjectOutlined,
  ReadOutlined,
  CalendarOutlined,
  DollarOutlined,
  AuditOutlined,
  MailOutlined,
  EyeOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import {
  PageContainer,
  PageHeader,
  KpiGrid,
  KpiCard,
  SectionCard,
} from '../components/ui/PageLayout';
import { CustomTable } from '../components/CustomTable';
import { StatsAPI, QueueAPI, JobsAPI, EmailsAPI } from '../services/api';
import { FollowUpModal } from '../components/FollowUpModal';
import { SendEmailModal } from '../components/SendEmailModal';
import { JobDetailModal, STATUS_COLORS } from '../components/JobDetailModal';
import { EditJobModal } from '../components/EditJobModal';

const { Text } = Typography;

const getCompanyInitials = (name) => {
  if (!name) return 'CO';
  const clean = name.replace(/[^a-zA-Z0-9 ]/g, '').trim();
  const words = clean.split(/\s+/);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
};

const getAvatarGradient = (name) => {
  const gradients = [
    'linear-gradient(135deg, #465fff 0%, #3641f5 100%)',
    'linear-gradient(135deg, #0ba5ec 0%, #026aa2 100%)',
    'linear-gradient(135deg, #12b76a 0%, #039855 100%)',
    'linear-gradient(135deg, #7a5af8 0%, #5925dc 100%)',
    'linear-gradient(135deg, #f79009 0%, #dc6803 100%)',
    'linear-gradient(135deg, #ee46bc 0%, #c11574 100%)',
  ];
  let hash = 0;
  for (let i = 0; i < (name || '').length; i++) hash += name.charCodeAt(i);
  return gradients[Math.abs(hash) % gradients.length];
};

export function HomeDashboard({ onNavigateWorkspace, onTriggerTestModal }) {
  const [statsData, setStatsData] = useState(null);
  const [focusJobs, setFocusJobs] = useState([]);
  const [focusMode, setFocusMode] = useState('followups'); // 'followups' | 'recent'
  const [loading, setLoading] = useState(true);
  const [queueLoading, setQueueLoading] = useState(false);
  const [checkingReplies, setCheckingReplies] = useState(false);

  // Modals for quick action right from Home
  const [activeJob, setActiveJob] = useState(null);
  const [followUpModalVisible, setFollowUpModalVisible] = useState(false);
  const [sendEmailModalVisible, setSendEmailModalVisible] = useState(false);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [editModalVisible, setEditModalVisible] = useState(false);

  const fetchHomeData = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const [statsRes, followupsRes] = await Promise.all([
        StatsAPI.getStats(),
        JobsAPI.getJobs({
          page: 1,
          limit: 6,
          quickFilter: 'followups_due',
          excludeSuppressed: true,
        }),
      ]);

      setStatsData(statsRes);

      if ((followupsRes?.jobs || []).length > 0) {
        setFocusJobs(followupsRes.jobs);
        setFocusMode('followups');
      } else {
        const recentRes = await JobsAPI.getJobs({
          page: 1,
          limit: 6,
          excludeSuppressed: true,
        });
        setFocusJobs(recentRes.jobs || []);
        setFocusMode('recent');
      }
    } catch (err) {
      console.error('Error loading Home dashboard:', err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchHomeData(false);
    const interval = setInterval(() => fetchHomeData(true), 8000);
    return () => clearInterval(interval);
  }, []);

  const handleToggleQueue = async () => {
    if (!statsData?.stats) return;
    try {
      setQueueLoading(true);
      if (statsData.stats.queueState === 'RUNNING') {
        await QueueAPI.pauseQueue();
        message.info('Outreach queue paused');
      } else {
        await QueueAPI.startQueue();
        message.success('Outreach queue started');
      }
      await fetchHomeData(true);
    } catch (err) {
      message.error('Failed to update queue state');
    } finally {
      setQueueLoading(false);
    }
  };

  const handleCheckReplies = async () => {
    try {
      setCheckingReplies(true);
      const res = await EmailsAPI.checkReplies();
      const repliesCount = res.repliesMatched || 0;
      const bouncesCount = res.bouncesMatched || 0;
      if (repliesCount > 0 || bouncesCount > 0) {
        message.success(
          `Synced inbox: ${repliesCount} reply(s) and ${bouncesCount} bounce(s) updated.`
        );
        fetchHomeData(true);
      } else {
        message.info(res.message || 'Inbox checked: No new replies or bounces.');
      }
    } catch (err) {
      message.error(err.response?.data?.error || 'Failed to check IMAP inbox');
    } finally {
      setCheckingReplies(false);
    }
  };

  const stats = statsData?.stats || {};
  const isRunning = stats.queueState === 'RUNNING';
  const sentToday = stats.sentToday || 0;
  const dailyLimit = stats.dailyLimit || 50;
  const progressPercent = Math.min(100, Math.round((sentToday / dailyLimit) * 100));
  const followupsCount = stats.followupsScheduled || stats.followupsDue || 0;
  const repliesAndInterviews = (stats.replies || 0) + (stats.interviews || 0);

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  const columns = [
    {
      title: 'Company',
      dataIndex: 'company',
      key: 'company',
      render: (company, record) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
          <div
            className="company-avatar"
            style={{ background: getAvatarGradient(company) }}
          >
            {getCompanyInitials(company)}
          </div>
          <div>
            <a
              onClick={() => {
                setActiveJob(record);
                setDetailModalVisible(true);
              }}
              style={{
                fontWeight: 700,
                fontSize: 13.5,
                color: 'var(--text-primary)',
                display: 'inline-block',
              }}
            >
              {company}
            </a>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {record.job?.location || record.location || 'India'}
              {record.remote ? ' · Remote' : ''}
            </div>
          </div>
        </div>
      ),
    },
    {
      title: 'Role & Contact',
      dataIndex: 'role',
      key: 'role',
      render: (role, record) => (
        <div>
          <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: 13 }}>
            {role}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {record.contact?.hrName || record.hrName || 'Hiring Team'}
          </div>
        </div>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status) => (
        <Tag
          color={STATUS_COLORS[status] || 'default'}
          style={{ fontWeight: 600, borderRadius: 6, margin: 0 }}
        >
          {(status || 'NEW').replace(/_/g, ' ')}
        </Tag>
      ),
    },
    {
      title: 'Follow-up',
      key: 'followUp',
      render: (_, record) => {
        const nextDate = record.tracking?.nextFollowUpAt;
        if (!nextDate) {
          return (
            <Button
              size="small"
              type="text"
              style={{ color: 'var(--brand-text)', padding: '0 8px', height: 28 }}
              onClick={() => {
                setActiveJob(record);
                setFollowUpModalVisible(true);
              }}
            >
              + Schedule
            </Button>
          );
        }
        const due = dayjs(nextDate);
        const isOverdue = due.isBefore(dayjs(), 'day');
        const isToday = due.isSame(dayjs(), 'day');
        return (
          <Tag
            color={isOverdue ? 'error' : isToday ? 'warning' : 'processing'}
            style={{ cursor: 'pointer', borderRadius: 6, fontWeight: 600, margin: 0 }}
            onClick={() => {
              setActiveJob(record);
              setFollowUpModalVisible(true);
            }}
          >
            {isOverdue
              ? `Overdue (${due.format('DD MMM')})`
              : isToday
              ? 'Due Today'
              : due.format('DD MMM')}
          </Tag>
        );
      },
    },
    {
      title: 'Actions',
      key: 'actions',
      align: 'right',
      width: 140,
      render: (_, record) => (
        <div className="dashboard-row-actions">
          <Tooltip title="Send / Preview Email">
            <Button
              size="small"
              type="text"
              icon={<MailOutlined />}
              className="row-action-icon primary"
              onClick={() => {
                setActiveJob(record);
                setSendEmailModalVisible(true);
              }}
            />
          </Tooltip>
          <Tooltip title="Follow-up Sequence">
            <Button
              size="small"
              type="text"
              icon={<BellOutlined />}
              className="row-action-icon"
              onClick={() => {
                setActiveJob(record);
                setFollowUpModalVisible(true);
              }}
            />
          </Tooltip>
          <Tooltip title="Opportunity Details">
            <Button
              size="small"
              type="text"
              icon={<EyeOutlined />}
              className="row-action-icon"
              onClick={() => {
                setActiveJob(record);
                setDetailModalVisible(true);
              }}
            />
          </Tooltip>
        </div>
      ),
    },
  ];

  const workspaceCards = [
    {
      key: 'jobs',
      title: 'Jobs & Outreach CRM',
      desc: 'Pipeline, JobGPT discovery, human review, and rate-limited email queue.',
      icon: <LaptopOutlined />,
      stat: `${stats.total || 0} Opportunities`,
      tone: 'brand',
      actionLabel: 'Open Jobs',
      onClick: () => onNavigateWorkspace('jobs', 'pipeline'),
    },
    {
      key: 'planner',
      title: 'Schedule & Planner',
      desc: 'Interactive calendar of recruiter follow-ups, interviews, and daily outreach.',
      icon: <CalendarOutlined />,
      stat: `${followupsCount} Scheduled`,
      tone: 'warning',
      actionLabel: 'Open Planner',
      onClick: () => onNavigateWorkspace('planner'),
    },
    {
      key: 'documents',
      title: 'Documents & PDF Studio',
      desc: 'Vector PDF redaction, document editing, and resume attachment management.',
      icon: <FilePdfOutlined />,
      stat: 'PDF Editor Ready',
      tone: 'info',
      actionLabel: 'Open Studio',
      onClick: () => onNavigateWorkspace('documents'),
    },
    {
      key: 'freelance',
      title: 'Freelance Projects',
      desc: 'Client deliverables, active milestones, proposals, and retainers.',
      icon: <ProjectOutlined />,
      stat: 'Workspace Ready',
      tone: 'default',
      actionLabel: 'Open Freelance',
      onClick: () => onNavigateWorkspace('freelance'),
    },
    {
      key: 'learning',
      title: 'Learning & Upskilling',
      desc: 'Track technical courses, study logs, proof-of-work repos, and skill mastery.',
      icon: <ReadOutlined />,
      stat: 'Workspace Ready',
      tone: 'default',
      actionLabel: 'Open Learning',
      onClick: () => onNavigateWorkspace('learning'),
    },
    {
      key: 'finance',
      title: 'Finance & Income',
      desc: 'Track freelance invoices, payment receipts, expenses, and monthly revenue.',
      icon: <DollarOutlined />,
      stat: 'Workspace Ready',
      tone: 'default',
      actionLabel: 'Open Finance',
      onClick: () => onNavigateWorkspace('finance'),
    },
  ];

  return (
    <PageContainer>
      {/* 1. Standard Page Header */}
      <PageHeader
        eyebrow="PERSONAL COMMAND CENTER"
        title={`${greeting}, Jeny`}
        badge={`${stats.total || 0} Total Records`}
        subtitle="Your career outreach, follow-up schedule, document tools, and personal workspaces in one unified place."
        actions={
          <>
            <Button
              icon={<ReloadOutlined />}
              onClick={() => fetchHomeData(false)}
              loading={loading}
            >
              Refresh
            </Button>
            <Button
              icon={<SyncOutlined spin={checkingReplies} />}
              onClick={handleCheckReplies}
              disabled={checkingReplies}
            >
              Sync Replies
            </Button>
            <Button
              icon={<ThunderboltOutlined />}
              onClick={() => onNavigateWorkspace('jobs', 'jobgpt')}
            >
              JobGPT Discover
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

      {/* 2. KPI Summary Section (TailAdmin 4-column metric grid) */}
      <KpiGrid columns={4}>
        <KpiCard
          label="Active Opportunities"
          value={stats.total || 0}
          icon={<LaptopOutlined />}
          tone="brand"
          onClick={() => onNavigateWorkspace('jobs', 'pipeline')}
          meta={`${stats.review || 0} in review`}
        />

        <KpiCard
          label="Follow-ups Attention"
          value={followupsCount}
          icon={<BellOutlined />}
          tone={followupsCount > 0 ? 'warning' : 'default'}
          onClick={() => onNavigateWorkspace('jobs', 'pipeline')}
          meta="Due / scheduled"
        />

        <KpiCard
          label="Applications Sent"
          value={stats.applicationsSent || stats.sent || 0}
          icon={<SendOutlined />}
          tone="success"
          onClick={() => onNavigateWorkspace('jobs', 'queue')}
          meta={`${sentToday}/${dailyLimit} today`}
        />

        <KpiCard
          label="Replies & Interviews"
          value={repliesAndInterviews}
          icon={<CheckCircleOutlined />}
          tone="info"
          onClick={() => onNavigateWorkspace('jobs', 'pipeline')}
          meta={`${stats.interviews || 0} interviews`}
        />
      </KpiGrid>

      {/* 3. Main Operational Split: Priority Attention Table + Dispatch Engine */}
      <Row gutter={[24, 24]}>
        <Col xs={24} xl={15}>
          <SectionCard
            title={
              focusMode === 'followups'
                ? 'Priority Follow-ups Requiring Attention'
                : 'Recent Opportunity Records'
            }
            subtitle={
              focusMode === 'followups'
                ? 'Contacts with due or scheduled follow-ups so no conversation slips through.'
                : 'Latest opportunities added to your Jobs pipeline.'
            }
            badge={focusJobs.length}
            noPadding
            actions={
              <>
                {stats.review > 0 && (
                  <Button
                    size="small"
                    icon={<AuditOutlined />}
                    onClick={() => onNavigateWorkspace('jobs', 'review')}
                  >
                    Review Queue ({stats.review})
                  </Button>
                )}
                <Button
                  size="small"
                  type="primary"
                  ghost
                  icon={<ArrowRightOutlined />}
                  onClick={() => onNavigateWorkspace('jobs', 'pipeline')}
                >
                  View All Jobs
                </Button>
              </>
            }
          >
            <CustomTable
              dataSource={focusJobs}
              columns={columns}
              rowKey="_id"
              loading={loading}
              pagination={false}
              locale={{
                emptyText: (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="No active records yet. Import leads or discover via JobGPT."
                  />
                ),
              }}
            />
          </SectionCard>
        </Col>

        <Col xs={24} xl={9}>
          <SectionCard
            title="Outbound Dispatch Engine"
            subtitle="Sequential rate-limited mailer & daily quota protection."
            badge={stats.queueState || 'IDLE'}
            actions={
              <Button
                size="small"
                type={isRunning ? 'default' : 'primary'}
                danger={isRunning}
                icon={isRunning ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
                loading={queueLoading}
                onClick={handleToggleQueue}
              >
                {isRunning ? 'Pause Queue' : 'Start Queue'}
              </Button>
            }
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
              {/* Daily Send Quota Progress */}
              <div
                style={{
                  padding: 'var(--space-4)',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--surface-subtle)',
                  border: '1px solid var(--border)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 'var(--space-2)',
                  }}
                >
                  <Text style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)' }}>
                    Daily Send Quota
                  </Text>
                  <Text strong style={{ fontSize: 13, color: 'var(--text-primary)' }}>
                    {sentToday} / {dailyLimit} sent ({Math.max(0, dailyLimit - sentToday)} left)
                  </Text>
                </div>
                <Progress
                  percent={progressPercent}
                  showInfo={false}
                  strokeColor={{
                    '0%': '#465fff',
                    '100%': progressPercent >= 100 ? '#f04438' : '#7592ff',
                  }}
                />
              </div>

              {/* Queue Breakdown Metrics */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: 'var(--space-3)',
                }}
              >
                <div
                  style={{
                    padding: 'var(--space-3)',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border)',
                    background: 'var(--surface)',
                  }}
                >
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>
                    IN REVIEW
                  </div>
                  <div
                    style={{
                      fontSize: 20,
                      fontWeight: 800,
                      color: 'var(--text-primary)',
                      marginTop: 2,
                    }}
                  >
                    {stats.review || 0}
                  </div>
                </div>

                <div
                  style={{
                    padding: 'var(--space-3)',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border)',
                    background: 'var(--surface)',
                  }}
                >
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>
                    QUEUED
                  </div>
                  <div
                    style={{
                      fontSize: 20,
                      fontWeight: 800,
                      color: 'var(--brand-text)',
                      marginTop: 2,
                    }}
                  >
                    {stats.queued || 0}
                  </div>
                </div>

                <div
                  style={{
                    padding: 'var(--space-3)',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border)',
                    background: 'var(--surface)',
                  }}
                >
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>
                    BOUNCED
                  </div>
                  <div
                    style={{
                      fontSize: 20,
                      fontWeight: 800,
                      color: 'var(--status-danger-text)',
                      marginTop: 2,
                    }}
                  >
                    {stats.bounced || 0}
                  </div>
                </div>
              </div>

              {/* Quick Actions Footer */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 'var(--space-2)',
                  paddingTop: 'var(--space-3)',
                  borderTop: '1px solid var(--border-subtle)',
                }}
              >
                <Button size="small" onClick={() => onTriggerTestModal()}>
                  Send Safe Test Email
                </Button>
                <Button
                  size="small"
                  type="link"
                  onClick={() => onNavigateWorkspace('jobs', 'queue')}
                  style={{ fontWeight: 600, padding: 0 }}
                >
                  Manage Queue & DNS Filter →
                </Button>
              </div>
            </div>
          </SectionCard>
        </Col>
      </Row>

      {/* 4. Workspaces Directory */}
      <SectionCard
        title="JenyOS Workspaces"
        subtitle="Navigate across your career outreach, schedule planner, document studio, freelance projects, and learning modules."
      >
        <div className="jenyos-workspace-grid">
          {workspaceCards.map((ws) => (
            <div
              key={ws.key}
              className="jenyos-kpi-card clickable"
              onClick={ws.onClick}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  ws.onClick();
                }
              }}
            >
              <div className="jenyos-kpi-top">
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                  <span
                    className="jenyos-kpi-icon"
                    style={{
                      background:
                        ws.tone === 'brand'
                          ? 'var(--brand-subtle)'
                          : ws.tone === 'warning'
                          ? 'var(--status-warning-bg)'
                          : ws.tone === 'info'
                          ? 'var(--status-info-bg)'
                          : 'var(--surface-muted)',
                      color:
                        ws.tone === 'brand'
                          ? 'var(--brand-text)'
                          : ws.tone === 'warning'
                          ? 'var(--status-warning-text)'
                          : ws.tone === 'info'
                          ? 'var(--status-info-text)'
                          : 'var(--text-secondary)',
                    }}
                  >
                    {ws.icon}
                  </span>
                  <strong style={{ fontSize: 15, color: 'var(--text-primary)' }}>
                    {ws.title}
                  </strong>
                </div>
                <Tag style={{ margin: 0, borderRadius: 6, fontWeight: 600 }}>{ws.stat}</Tag>
              </div>

              <p
                style={{
                  fontSize: 13,
                  color: 'var(--text-muted)',
                  lineHeight: 1.5,
                  margin: 0,
                }}
              >
                {ws.desc}
              </p>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingTop: 'var(--space-2)',
                  borderTop: '1px solid var(--border-subtle)',
                  fontSize: 12.5,
                  fontWeight: 700,
                  color: 'var(--brand-text)',
                }}
              >
                <span>{ws.actionLabel}</span>
                <ArrowRightOutlined style={{ fontSize: 11 }} />
              </div>
            </div>
          ))}
        </div>
      </SectionCard>

      {/* Modals */}
      <FollowUpModal
        visible={followUpModalVisible}
        job={activeJob}
        onClose={() => setFollowUpModalVisible(false)}
        onSuccess={() => fetchHomeData(true)}
      />

      <SendEmailModal
        visible={sendEmailModalVisible}
        job={activeJob}
        onClose={() => setSendEmailModalVisible(false)}
        onSuccess={() => fetchHomeData(true)}
      />

      <JobDetailModal
        job={activeJob}
        visible={detailModalVisible}
        onClose={() => setDetailModalVisible(false)}
        onEdit={(job) => {
          setActiveJob(job);
          setDetailModalVisible(false);
          setEditModalVisible(true);
        }}
        onPreviewEmail={() => {
          setDetailModalVisible(false);
          setSendEmailModalVisible(true);
        }}
        onTriggerSendEmail={(job) => {
          setActiveJob(job);
          setDetailModalVisible(false);
          setSendEmailModalVisible(true);
        }}
        onTriggerFollowUp={(job) => {
          setActiveJob(job);
          setDetailModalVisible(false);
          setFollowUpModalVisible(true);
        }}
        onRefresh={() => fetchHomeData(true)}
      />

      <EditJobModal
        job={activeJob}
        visible={editModalVisible}
        onClose={() => setEditModalVisible(false)}
        onSaved={() => fetchHomeData(true)}
      />
    </PageContainer>
  );
}

export default HomeDashboard;

