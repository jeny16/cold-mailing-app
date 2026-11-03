import React, { useEffect, useState } from 'react';
import {
  Button,
  Tag,
  Typography,
  Alert,
  Tooltip,
  Input,
  Select,
  Segmented,
  message,
  Modal,
  Dropdown,
} from 'antd';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  UploadOutlined,
  AuditOutlined,
  WarningOutlined,
  WhatsAppOutlined,
  MailOutlined,
  PlusOutlined,
  LinkedinOutlined,
  PhoneOutlined,
  BellOutlined,
  EyeOutlined,
  SearchOutlined,
  ReloadOutlined,
  DeleteOutlined,
  SyncOutlined,
  ExclamationCircleOutlined,
  ThunderboltOutlined,
  UserOutlined,
  MoreOutlined,
  CalendarOutlined,
  TableOutlined,
  AppstoreOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import {
  PageContainer,
  PageHeader,
  KpiGrid,
  KpiCard,
  FilterToolbar,
} from '../components/ui/PageLayout';
import { CustomTable } from '../components/CustomTable';
import { KanbanView } from '../components/views/KanbanView';
import { CalendarView } from '../components/views/CalendarView';
import { StatsAPI, QueueAPI, JobsAPI, EmailsAPI } from '../services/api';
import { WhatsAppModal } from '../components/WhatsAppModal';
import { SendEmailModal } from '../components/SendEmailModal';
import { AddCompanyModal } from '../components/AddCompanyModal';
import { FollowUpModal } from '../components/FollowUpModal';
import { JobDetailModal, STATUS_COLORS } from '../components/JobDetailModal';
import { EditJobModal } from '../components/EditJobModal';

const { Option } = Select;

const getCompanyInitials = (name) => {
  if (!name) return 'CO';
  const clean = name.replace(/[^a-zA-Z0-9 ]/g, '').trim();
  const words = clean.split(/\s+/);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
};

const getAvatarGradient = (name) => {
  const gradients = [
    'linear-gradient(135deg, #0f766e 0%, #115e59 100%)',
    'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
    'linear-gradient(135deg, #059669 0%, #047857 100%)',
    'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)',
    'linear-gradient(135deg, #d97706 0%, #b45309 100%)',
    'linear-gradient(135deg, #0891b2 0%, #0e7490 100%)',
  ];
  let hash = 0;
  for (let i = 0; i < (name || '').length; i++) hash += name.charCodeAt(i);
  return gradients[Math.abs(hash) % gradients.length];
};

export function Dashboard({ onNavigate, onTriggerTestModal }) {
  const [statsData, setStatsData] = useState(null);
  const [viewMode, setViewMode] = useState('table'); // 'table' | 'kanban' | 'calendar'

  // Table State
  const [jobs, setJobs] = useState([]);
  const [jobsLoading, setJobsLoading] = useState(false);
  const [totalJobs, setTotalJobs] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [quickFilter, setQuickFilter] = useState('all');

  // Modals
  const [activeJob, setActiveJob] = useState(null);
  const [whatsAppModalVisible, setWhatsAppModalVisible] = useState(false);
  const [sendEmailModalVisible, setSendEmailModalVisible] = useState(false);
  const [addCompanyModalVisible, setAddCompanyModalVisible] = useState(false);
  const [followUpModalVisible, setFollowUpModalVisible] = useState(false);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [editModalVisible, setEditModalVisible] = useState(false);

  // Duplicate cleanup & IMAP state
  const [duplicateCount, setDuplicateCount] = useState(0);
  const [cleaningDuplicates, setCleaningDuplicates] = useState(false);
  const [checkingReplies, setCheckingReplies] = useState(false);
  const [queueFollowUpsLoading, setQueueFollowUpsLoading] = useState(false);

  const fetchStats = async () => {
    try {
      const res = await StatsAPI.getStats();
      setStatsData(res);
    } catch (err) {
      console.error('Error fetching stats:', err);
    }
  };

  const fetchDuplicateStats = async () => {
    try {
      const res = await JobsAPI.getDuplicateStats();
      setDuplicateCount(res.totalDuplicates || 0);
    } catch (err) {
      console.error('Error fetching duplicate stats:', err);
    }
  };

  const handleCleanupDuplicates = () => {
    Modal.confirm({
      title: 'Clean Up Duplicate Records?',
      icon: <ExclamationCircleOutlined style={{ color: '#ef4444' }} />,
      content: (
        <div style={{ marginTop: 8 }}>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
            This will scan your CRM database, retain the most active and complete master record for each opportunity, and permanently remove redundant duplicate entries.
          </p>
          {duplicateCount > 0 ? (
            <p
              style={{
                fontWeight: 700,
                color: 'var(--status-warning-text)',
                background: 'var(--status-warning-bg)',
                padding: '6px 12px',
                borderRadius: 6,
                marginTop: 8,
              }}
            >
              Detected duplicates to remove: {duplicateCount}
            </p>
          ) : (
            <p style={{ color: 'var(--text-muted)' }}>
              Checking and purging any duplicate entries...
            </p>
          )}
        </div>
      ),
      okText: 'Clean Up Duplicates Now',
      okType: 'danger',
      cancelText: 'Cancel',
      onOk: async () => {
        try {
          setCleaningDuplicates(true);
          const res = await JobsAPI.cleanupDuplicates();
          if (res.deletedCount > 0) {
            message.success(`Successfully removed ${res.deletedCount} duplicate record(s)!`);
          } else {
            message.info('No duplicate records found to clean up.');
          }
          fetchJobs();
          fetchStats();
          fetchDuplicateStats();
        } catch (err) {
          message.error(err.response?.data?.error || 'Failed to clean duplicates');
        } finally {
          setCleaningDuplicates(false);
        }
      },
    });
  };

  const handleCheckReplies = async () => {
    try {
      setCheckingReplies(true);
      const res = await EmailsAPI.checkReplies();
      const repliesCount = res.repliesMatched || 0;
      const bouncesCount = res.bouncesMatched || 0;

      if (repliesCount > 0 || bouncesCount > 0) {
        const parts = [];
        if (repliesCount > 0) parts.push(`${repliesCount} new HR reply(s)`);
        if (bouncesCount > 0) parts.push(`${bouncesCount} bounced email(s)`);
        message.success(`${parts.join(' & ')} detected! CRM statuses updated.`);
        fetchJobs();
        fetchStats();
      } else if (res.configured === false) {
        Modal.info({
          title: 'IMAP Reply & Bounce Tracking',
          content: (
            <div style={{ marginTop: 8 }}>
              <p style={{ color: 'var(--text-secondary)' }}>{res.message}</p>
              <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                To track replies and delivery failures live from your email inbox (Gmail, Outlook, Zoho), go to <strong>Settings</strong> and enter your email address and App Password.
              </p>
              <div className="jenyos-actions-bar" style={{ marginTop: 14 }}>
                <Button
                  type="primary"
                  icon={<ThunderboltOutlined />}
                  onClick={async () => {
                    Modal.destroyAll();
                    try {
                      const simRes = await EmailsAPI.simulateReply();
                      message.success(simRes.message || 'Simulated reply generated!');
                      fetchJobs();
                      fetchStats();
                    } catch (simErr) {
                      message.error(simErr.response?.data?.error || 'Simulation failed');
                    }
                  }}
                >
                  Simulate HR Reply
                </Button>
                <Button
                  danger
                  icon={<CloseCircleOutlined />}
                  onClick={async () => {
                    Modal.destroyAll();
                    try {
                      const simRes = await EmailsAPI.simulateBounce({
                        bouncedEmail: 'dev@ansorbit.com',
                        reason: '550 5.1.1 User does not exist - Address not found',
                      });
                      message.success(simRes.message || 'Simulated bounce generated!');
                      fetchJobs();
                      fetchStats();
                    } catch (simErr) {
                      message.error(simErr.response?.data?.error || 'Bounce simulation failed');
                    }
                  }}
                >
                  Simulate Bounced Email
                </Button>
              </div>
            </div>
          ),
        });
      } else {
        message.info(res.message || 'Checked inbox: No new HR replies or bounces detected.');
      }
    } catch (err) {
      message.error(err.response?.data?.error || 'Failed to check replies via IMAP');
    } finally {
      setCheckingReplies(false);
    }
  };

  const fetchJobs = async () => {
    try {
      setJobsLoading(true);
      const params = {
        page,
        limit: pageSize,
        search: search.trim() || undefined,
        status: statusFilter !== 'ALL' ? statusFilter : undefined,
        quickFilter: quickFilter !== 'all' ? quickFilter : undefined,
        excludeSuppressed: true,
      };
      const res = await JobsAPI.getJobs(params);
      setJobs(res.jobs || []);
      setTotalJobs(res.total || 0);
    } catch (err) {
      console.error('Error loading jobs:', err);
      message.error('Failed to load opportunities');
    } finally {
      setJobsLoading(false);
    }
  };

  const refreshAll = () => {
    fetchStats();
    fetchJobs();
    fetchDuplicateStats();
  };

  const handleQueueAllFollowUps = () => {
    Modal.confirm({
      title: 'Queue All Due Follow-up Emails?',
      icon: <BellOutlined style={{ color: '#d97706' }} />,
      content: (
        <div style={{ marginTop: 8 }}>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
            This will automatically find every contact with a <strong>due or overdue follow-up</strong> and add them to the send queue, then start the queue immediately.
          </p>
          <p
            style={{
              color: 'var(--status-warning-text)',
              background: 'var(--status-warning-bg)',
              padding: '6px 12px',
              borderRadius: 6,
              fontWeight: 600,
              fontSize: 12,
              marginTop: 8,
            }}
          >
            Bounced and suppressed contacts are automatically excluded.
          </p>
        </div>
      ),
      okText: 'Queue & Send Follow-ups',
      okType: 'primary',
      cancelText: 'Cancel',
      onOk: async () => {
        try {
          setQueueFollowUpsLoading(true);
          const res = await QueueAPI.queueFollowUps();
          if (res.queuedCount > 0) {
            message.success(`${res.queuedCount} follow-up email(s) queued and queue started!`);
          } else {
            message.info('No due follow-up emails found. All caught up!');
          }
          refreshAll();
        } catch (err) {
          message.error(err.response?.data?.error || 'Failed to queue follow-ups');
        } finally {
          setQueueFollowUpsLoading(false);
        }
      },
    });
  };

  useEffect(() => {
    fetchStats();
    fetchDuplicateStats();
    const interval = setInterval(fetchStats, 6000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    fetchJobs();
  }, [page, pageSize, statusFilter, quickFilter]);

  const handleQuickFilterClick = (filterKey) => {
    setQuickFilter(filterKey);
    setPage(1);
  };

  const stats = statsData?.stats || {};
  const followupsCount = stats.followupsScheduled || stats.followupsDue || 0;

  // Table Columns
  const columns = [
    {
      title: 'Company',
      dataIndex: 'company',
      key: 'company',
      sorter: (a, b) => a.company.localeCompare(b.company),
      render: (company, record) => {
        const initials = getCompanyInitials(company);
        const bgGradient = getAvatarGradient(company);

        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
            <div className="company-avatar" style={{ background: bgGradient }} title={company}>
              {initials}
            </div>
            <div>
              <a
                onClick={() => {
                  setActiveJob(record);
                  setDetailModalVisible(true);
                }}
                style={{
                  fontWeight: 700,
                  fontSize: 14,
                  color: 'var(--text-primary)',
                  lineHeight: 1.3,
                  display: 'inline-block',
                }}
              >
                {company}
              </a>
              <div
                style={{
                  marginTop: 4,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  flexWrap: 'wrap',
                }}
              >
                <Tag
                  style={{
                    fontSize: 11,
                    padding: '0 6px',
                    borderRadius: 4,
                    margin: 0,
                  }}
                >
                  {record.job?.location || record.location || 'Ahmedabad'}
                </Tag>
                {record.remote && (
                  <Tag
                    color="purple"
                    style={{ fontSize: 11, padding: '0 6px', borderRadius: 4, margin: 0 }}
                  >
                    Remote
                  </Tag>
                )}
                {record.isDuplicate && (
                  <Tooltip title={record.duplicateReason || 'Potential duplicate contact'}>
                    <Tag
                      color="warning"
                      icon={<WarningOutlined />}
                      style={{ fontSize: 11, padding: '0 6px', borderRadius: 4, margin: 0 }}
                    >
                      Duplicate
                    </Tag>
                  </Tooltip>
                )}
              </div>
            </div>
          </div>
        );
      },
    },
    {
      title: 'Role & Contact',
      dataIndex: 'role',
      key: 'role',
      render: (role, record) => {
        const hrName = record.contact?.hrName || record.hrName;
        return (
          <div>
            <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: 13.5 }}>
              {role}
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                marginTop: 3,
                color: 'var(--text-muted)',
                fontSize: 12,
              }}
            >
              <UserOutlined style={{ fontSize: 11 }} />
              <span>{hrName || 'Hiring Team'}</span>
            </div>
          </div>
        );
      },
    },
    {
      title: 'Email',
      key: 'email',
      align: 'center',
      render: (_, record) => {
        const emailStatus = record.email?.status || '';
        const isSent =
          emailStatus === 'sent' ||
          record.status === 'EMAIL_SENT' ||
          record.status === 'SENT';
        const hasEmail = Boolean(record.contact?.email || record.hrEmail);

        if (!hasEmail) {
          return <span style={{ color: 'var(--text-subtle)' }}>—</span>;
        }

        if (isSent) {
          return (
            <Tooltip
              title={`Sent on ${
                record.email?.sentAt
                  ? dayjs(record.email.sentAt).format('DD MMM YYYY, hh:mm A')
                  : 'Recorded'
              }`}
            >
              <Tag
                color="success"
                icon={<CheckCircleOutlined />}
                style={{ margin: 0, fontWeight: 600, borderRadius: 6 }}
              >
                Sent
              </Tag>
            </Tooltip>
          );
        }

        if (record.status === 'SENDING') {
          return (
            <Tag color="processing" style={{ margin: 0, fontWeight: 600, borderRadius: 6 }}>
              Sending
            </Tag>
          );
        }

        if (record.status === 'BOUNCED' || emailStatus === 'bounced') {
          return (
            <Tooltip
              title={`Delivery Failed: ${
                record.contactVerification?.reason ||
                record.lastError ||
                '550 5.1.1 User does not exist'
              }`}
            >
              <Tag
                color="error"
                icon={<CloseCircleOutlined />}
                style={{ margin: 0, fontWeight: 600, borderRadius: 6 }}
              >
                Bounced
              </Tag>
            </Tooltip>
          );
        }

        if (emailStatus === 'failed' || record.status === 'FAILED') {
          return (
            <Tag color="error" style={{ margin: 0, fontWeight: 600, borderRadius: 6 }}>
              Failed
            </Tag>
          );
        }

        return (
          <Tooltip title={`Ready to dispatch to ${record.contact?.email || record.hrEmail}`}>
            <Tag style={{ margin: 0, fontWeight: 600, borderRadius: 6 }}>Ready</Tag>
          </Tooltip>
        );
      },
    },
    {
      title: 'WhatsApp',
      key: 'whatsapp',
      align: 'center',
      render: (_, record) => {
        const waStatus = record.whatsapp?.status || '';
        const isSent = waStatus === 'sent' || record.status === 'WHATSAPP_SENT';
        const isCopied = waStatus === 'copied';
        const phone = record.contact?.phone || record.whatsapp?.phone || '';

        if (!phone) {
          return <span style={{ color: 'var(--text-subtle)' }}>—</span>;
        }

        if (isSent) {
          return (
            <Tooltip
              title={`Sent manually on ${
                record.whatsapp?.sentAt
                  ? dayjs(record.whatsapp.sentAt).format('DD MMM, hh:mm A')
                  : 'Recorded'
              }`}
            >
              <Tag
                color="success"
                icon={<CheckCircleOutlined />}
                style={{ margin: 0, fontWeight: 600, borderRadius: 6 }}
              >
                Sent
              </Tag>
            </Tooltip>
          );
        }

        if (isCopied) {
          return (
            <Tag
              color="warning"
              icon={<ClockCircleOutlined />}
              style={{ margin: 0, fontWeight: 600, borderRadius: 6 }}
            >
              Copied
            </Tag>
          );
        }

        return (
          <Tooltip title={`Click to message ${phone}`}>
            <Tag
              color="success"
              icon={<WhatsAppOutlined />}
              onClick={() => {
                setActiveJob(record);
                setWhatsAppModalVisible(true);
              }}
              style={{
                margin: 0,
                fontWeight: 600,
                borderRadius: 6,
                cursor: 'pointer',
              }}
            >
              Ready
            </Tag>
          </Tooltip>
        );
      },
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        const color = STATUS_COLORS[status] || 'default';
        const isBounced = status === 'BOUNCED';
        const isNoReq = status === 'NO_REQUIREMENT' || status === 'NO_FOLLOW_UP';

        let label = (status || 'NEW').replace(/_/g, ' ');
        if (isBounced) label = 'BOUNCED';
        else if (isNoReq) label = 'NO OPENING';
        else if (status === 'FOLLOW_UP_1_DUE') label = 'FOLLOW-UP 1 DUE';
        else if (status === 'FOLLOW_UP_1_SENT') label = 'FOLLOW-UP 1 SENT';
        else if (status === 'FOLLOW_UP_2_DUE') label = 'FOLLOW-UP 2 DUE';
        else if (status === 'FOLLOW_UP_2_SENT') label = 'FOLLOW-UP 2 SENT';

        return (
          <Tag
            color={color}
            style={{
              fontWeight: 700,
              borderRadius: 6,
              fontSize: 11.5,
              padding: '2px 8px',
              margin: 0,
            }}
          >
            {label}
          </Tag>
        );
      },
    },
    {
      title: 'Follow-up Due',
      key: 'followUp',
      render: (_, record) => {
        const nextDate = record.tracking?.nextFollowUpAt;
        const isSuppressed =
          record.status === 'NO_REQUIREMENT' ||
          record.status === 'NO_FOLLOW_UP' ||
          record.status === 'REJECTED' ||
          record.status === 'CLOSED';

        if (record.status === 'BOUNCED') {
          return (
            <Tooltip title="Follow-up disabled: recipient email bounced/invalid">
              <Tag color="error" style={{ margin: 0, borderRadius: 6 }}>
                Disabled (Bounced)
              </Tag>
            </Tooltip>
          );
        }

        if (isSuppressed) {
          return (
            <Tooltip title="Follow-up permanently stopped">
              <Tag style={{ margin: 0, borderRadius: 6 }}>Suppressed</Tag>
            </Tooltip>
          );
        }

        if (record.jobType === 'general_inquiry' && !nextDate) {
          return <Tag style={{ margin: 0, borderRadius: 6 }}>General Inquiry</Tag>;
        }

        if (!nextDate) {
          return (
            <Button
              size="small"
              type="text"
              onClick={() => {
                setActiveJob(record);
                setFollowUpModalVisible(true);
              }}
              style={{ color: 'var(--brand-text)', fontSize: 12, padding: '0 8px', height: 28 }}
            >
              + Schedule
            </Button>
          );
        }

        const due = dayjs(nextDate);
        const today = dayjs();
        const isOverdue = due.isBefore(today, 'day');
        const isToday = due.isSame(today, 'day');

        if (isOverdue) {
          return (
            <Tooltip title={`Was due on ${due.format('DD MMM YYYY')}. Click to manage.`}>
              <Tag
                color="error"
                icon={<BellOutlined />}
                style={{ fontWeight: 600, borderRadius: 6, cursor: 'pointer', margin: 0 }}
                onClick={() => {
                  setActiveJob(record);
                  setFollowUpModalVisible(true);
                }}
              >
                Overdue ({due.format('DD MMM')})
              </Tag>
            </Tooltip>
          );
        }

        if (isToday) {
          return (
            <Tooltip title="Follow-up is due today! Click to manage.">
              <Tag
                color="warning"
                icon={<BellOutlined />}
                style={{ fontWeight: 600, borderRadius: 6, cursor: 'pointer', margin: 0 }}
                onClick={() => {
                  setActiveJob(record);
                  setFollowUpModalVisible(true);
                }}
              >
                Due Today
              </Tag>
            </Tooltip>
          );
        }

        return (
          <Tooltip title={`Scheduled for ${due.format('DD MMM YYYY')}. Click to manage.`}>
            <Tag
              color="processing"
              icon={<CalendarOutlined />}
              style={{ fontWeight: 600, borderRadius: 6, cursor: 'pointer', margin: 0 }}
              onClick={() => {
                setActiveJob(record);
                setFollowUpModalVisible(true);
              }}
            >
              {due.format('DD MMM')}
            </Tag>
          </Tooltip>
        );
      },
    },
    {
      title: 'Actions',
      key: 'actions',
      fixed: 'right',
      width: 220,
      align: 'right',
      render: (_, record) => {
        const phone = record.contact?.phone || record.whatsapp?.phone || '';
        const linkedin = record.contact?.linkedin || record.linkedin?.profileUrl || '';

        return (
          <div className="dashboard-row-actions">
            <Tooltip title="Send Application Email">
              <Button
                size="small"
                type="text"
                icon={<MailOutlined />}
                onClick={() => {
                  setActiveJob(record);
                  setSendEmailModalVisible(true);
                }}
                className="row-action-icon primary"
                aria-label="Send application email"
              />
            </Tooltip>

            <Tooltip title="Follow-up Manager & Sequence">
              <Button
                size="small"
                type="text"
                icon={<BellOutlined />}
                onClick={() => {
                  setActiveJob(record);
                  setFollowUpModalVisible(true);
                }}
                className="row-action-icon"
                aria-label="Manage follow-up"
              />
            </Tooltip>

            <Tooltip title="WhatsApp Outreach">
              <Button
                size="small"
                type="text"
                icon={<WhatsAppOutlined />}
                disabled={!phone}
                onClick={() => {
                  setActiveJob(record);
                  setWhatsAppModalVisible(true);
                }}
                className="row-action-icon"
                aria-label="WhatsApp outreach"
              />
            </Tooltip>

            {linkedin && (
              <Tooltip title="LinkedIn Profile">
                <Button
                  size="small"
                  type="text"
                  icon={<LinkedinOutlined />}
                  href={linkedin.startsWith('http') ? linkedin : `https://${linkedin}`}
                  target="_blank"
                  className="row-action-icon"
                  aria-label="LinkedIn profile"
                />
              </Tooltip>
            )}

            {phone && (
              <Tooltip title={`Call ${phone}`}>
                <Button
                  size="small"
                  type="text"
                  icon={<PhoneOutlined />}
                  href={`tel:${phone}`}
                  className="row-action-icon"
                  aria-label="Call contact"
                />
              </Tooltip>
            )}

            <Tooltip title="View Details & Activity Timeline">
              <Button
                size="small"
                type="text"
                icon={<EyeOutlined />}
                onClick={() => {
                  setActiveJob(record);
                  setDetailModalVisible(true);
                }}
                className="row-action-icon"
                aria-label="View details"
              />
            </Tooltip>

            {record.status !== 'BOUNCED' && (
              <Tooltip title="Mark as Bounced / Invalid Email">
                <Button
                  size="small"
                  type="text"
                  danger
                  icon={<CloseCircleOutlined />}
                  onClick={(e) => {
                    e.stopPropagation();
                    Modal.confirm({
                      title: `Mark ${record.company} as Bounced?`,
                      icon: <CloseCircleOutlined style={{ color: '#ef4444' }} />,
                      content: `This will mark "${
                        record.contact?.email || record.hrEmail
                      }" as an invalid/bounced email address and block further automated sends.`,
                      okText: 'Mark Bounced',
                      okType: 'danger',
                      onOk: async () => {
                        await JobsAPI.markBounced(record._id, {
                          reason: '550 5.1.1 User does not exist - Address not found',
                        });
                        message.success(`Marked ${record.company} as BOUNCED`);
                        refreshAll();
                      },
                    });
                  }}
                  className="row-action-icon danger"
                  aria-label="Mark bounced"
                />
              </Tooltip>
            )}
          </div>
        );
      },
    },
  ];

  const filterPills = [
    { key: 'all', label: `All (${stats.total || totalJobs})` },
    { key: 'followups_due', label: `Follow-ups (${followupsCount})` },
    { key: 'applications_sent', label: `Sent (${stats.applicationsSent || 0})` },
    { key: 'replies', label: `Replies (${stats.replies || 0})` },
    { key: 'interviews', label: `Interviews (${stats.interviews || 0})` },
    { key: 'whatsapp_pending', label: `WhatsApp (${stats.whatsappPending || 0})` },
    { key: 'emails_pending', label: `Emails Ready (${stats.emailsPending || 0})` },
    { key: 'no_requirement', label: `No Opening (${stats.noRequirement || 0})` },
    { key: 'bounced', label: `Bounced (${stats.bounced || 0})` },
  ];

  return (
    <PageContainer>
      {/* 1. Standard Page Header */}
      <PageHeader
        eyebrow="JOBS WORKSPACE"
        title="Jobs Pipeline"
        badge={`${totalJobs} Records`}
        subtitle="Manage opportunities, applications, follow-up sequences, and recruiter communication."
        actions={
          <>
            <Button
              icon={<SyncOutlined spin={checkingReplies} />}
              onClick={handleCheckReplies}
              disabled={checkingReplies}
            >
              Check Replies
            </Button>

            <Dropdown
              trigger={['click']}
              menu={{
                items: [
                  { key: 'import', icon: <UploadOutlined />, label: 'Import jobs (JSON)' },
                  {
                    key: 'review',
                    icon: <AuditOutlined />,
                    label: `Review staging (${stats.review || 0})`,
                  },
                  { type: 'divider' },
                  {
                    key: 'followups',
                    icon: <BellOutlined />,
                    label: 'Queue all due follow-ups',
                    disabled: queueFollowUpsLoading,
                  },
                  {
                    key: 'test',
                    icon: <MailOutlined />,
                    label: 'Send safe test email',
                  },
                  {
                    key: 'duplicates',
                    icon: <DeleteOutlined />,
                    label: `Clean up duplicates${duplicateCount ? ` (${duplicateCount})` : ''}`,
                    danger: true,
                    disabled: cleaningDuplicates,
                  },
                ],
                onClick: ({ key }) => {
                  if (key === 'import') onNavigate('import');
                  if (key === 'review') onNavigate('review');
                  if (key === 'followups') handleQueueAllFollowUps();
                  if (key === 'test') onTriggerTestModal();
                  if (key === 'duplicates') handleCleanupDuplicates();
                },
              }}
            >
              <Button icon={<MoreOutlined />}>More Actions</Button>
            </Dropdown>

            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setAddCompanyModalVisible(true)}
            >
              Add Opportunity
            </Button>
          </>
        }
      />

      {stats.dryRun && (
        <Alert
          type="warning"
          showIcon
          icon={<WarningOutlined />}
          message="Dry Run Simulation Active"
          description="Outreach emails sent via Queue or Direct Send are simulated and logged without live SMTP transmission. Toggle live mode in Settings."
          style={{ borderRadius: 'var(--radius-md)' }}
        />
      )}

      {/* 2. KPI Summary Row */}
      <KpiGrid>
        <KpiCard
          label="All Jobs"
          value={stats.total || totalJobs}
          meta="Active pipeline records"
          active={quickFilter === 'all'}
          onClick={() => handleQuickFilterClick('all')}
          tone="brand"
        />
        <KpiCard
          label="Follow-ups"
          value={followupsCount}
          meta="Require attention"
          active={quickFilter === 'followups_due'}
          onClick={() => handleQuickFilterClick('followups_due')}
          tone="warning"
        />
        <KpiCard
          label="Sent Outreach"
          value={stats.applicationsSent || 0}
          meta={`Today: ${stats.sentToday || 0} / ${stats.dailyLimit || 50}`}
          active={quickFilter === 'applications_sent'}
          onClick={() => handleQuickFilterClick('applications_sent')}
          tone="success"
        />
        <KpiCard
          label="Interviews & Replies"
          value={(stats.interviews || 0) + (stats.replies || 0)}
          meta={`${stats.interviews || 0} interviews · ${stats.replies || 0} replies`}
          active={quickFilter === 'interviews' || quickFilter === 'replies'}
          onClick={() => handleQuickFilterClick('replies')}
          tone="info"
        />
      </KpiGrid>

      {/* 3. Separated Filter & Search Toolbar */}
      <FilterToolbar
        left={
          <>
            <Input
              placeholder="Search company, role, HR name or email..."
              prefix={<SearchOutlined style={{ color: 'var(--text-subtle)' }} />}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onPressEnter={() => {
                setPage(1);
                fetchJobs();
              }}
              style={{ width: 300 }}
              allowClear
            />
            <Select
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val);
                setPage(1);
              }}
              style={{ width: 200 }}
            >
              <Option value="ALL">All Statuses</Option>
              <Option value="NEW">NEW</Option>
              <Option value="RESEARCHED">RESEARCHED</Option>
              <Option value="READY_TO_CONTACT">READY_TO_CONTACT</Option>
              <Option value="EMAIL_SENT">EMAIL_SENT</Option>
              <Option value="SENT">SENT</Option>
              <Option value="FOLLOW_UP_1_DUE">FOLLOW_UP_1_DUE</Option>
              <Option value="FOLLOW_UP_1_SENT">FOLLOW_UP_1_SENT</Option>
              <Option value="FOLLOW_UP_2_DUE">FOLLOW_UP_2_DUE</Option>
              <Option value="FOLLOW_UP_2_SENT">FOLLOW_UP_2_SENT</Option>
              <Option value="FOLLOW_UP">FOLLOW_UP</Option>
              <Option value="NO_REQUIREMENT">NO REQUIREMENT</Option>
              <Option value="WHATSAPP_PENDING">WHATSAPP_PENDING</Option>
              <Option value="WHATSAPP_SENT">WHATSAPP_SENT</Option>
              <Option value="LINKEDIN_CONTACTED">LINKEDIN_CONTACTED</Option>
              <Option value="REPLIED">REPLIED</Option>
              <Option value="INTERVIEW">INTERVIEW</Option>
              <Option value="BOUNCED">BOUNCED / INVALID</Option>
              <Option value="CLOSED">CLOSED</Option>
            </Select>
            <Button
              type="primary"
              ghost
              onClick={() => {
                setPage(1);
                fetchJobs();
              }}
            >
              Search
            </Button>
          </>
        }
        right={
          <>
            <Segmented
              value={viewMode}
              onChange={setViewMode}
              options={[
                { label: 'Table', value: 'table', icon: <TableOutlined /> },
                { label: 'Board', value: 'kanban', icon: <AppstoreOutlined /> },
                { label: 'Calendar', value: 'calendar', icon: <CalendarOutlined /> },
              ]}
            />
            <Button icon={<ReloadOutlined />} onClick={refreshAll}>
              Refresh
            </Button>
          </>
        }
        pills={filterPills.map((pill) => (
          <button
            key={pill.key}
            className={`jenyos-filter-pill ${quickFilter === pill.key ? 'active' : ''}`}
            onClick={() => handleQuickFilterClick(pill.key)}
          >
            {pill.label}
          </button>
        ))}
      />

      {/* 4. Main Content (Table / Kanban / Calendar) */}
      {viewMode === 'table' && (
        <CustomTable
          dataSource={jobs}
          columns={columns}
          rowKey="_id"
          loading={jobsLoading}
          pagination={{
            current: page,
            pageSize,
            total: totalJobs,
            showSizeChanger: true,
            onChange: (p, ps) => {
              setPage(p);
              setPageSize(ps);
            },
          }}
        />
      )}

      {viewMode === 'kanban' && (
        <KanbanView
          jobs={jobs}
          loading={jobsLoading}
          onCardClick={(job) => {
            setActiveJob(job);
            setDetailModalVisible(true);
          }}
          onFollowUpClick={(job) => {
            setActiveJob(job);
            setFollowUpModalVisible(true);
          }}
        />
      )}

      {viewMode === 'calendar' && (
        <CalendarView
          jobs={jobs}
          onJobClick={(job) => {
            setActiveJob(job);
            setDetailModalVisible(true);
          }}
        />
      )}

      {/* Modals */}
      <WhatsAppModal
        visible={whatsAppModalVisible}
        job={activeJob}
        onClose={() => setWhatsAppModalVisible(false)}
        onSuccess={refreshAll}
      />

      <SendEmailModal
        visible={sendEmailModalVisible}
        job={activeJob}
        onClose={() => setSendEmailModalVisible(false)}
        onSuccess={refreshAll}
      />

      <AddCompanyModal
        visible={addCompanyModalVisible}
        onClose={() => setAddCompanyModalVisible(false)}
        onSuccess={refreshAll}
      />

      <FollowUpModal
        visible={followUpModalVisible}
        job={activeJob}
        onClose={() => setFollowUpModalVisible(false)}
        onSuccess={refreshAll}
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
        onTriggerWhatsApp={(job) => {
          setActiveJob(job);
          setDetailModalVisible(false);
          setWhatsAppModalVisible(true);
        }}
        onTriggerFollowUp={(job) => {
          setActiveJob(job);
          setDetailModalVisible(false);
          setFollowUpModalVisible(true);
        }}
        onRefresh={refreshAll}
      />

      <EditJobModal
        job={activeJob}
        visible={editModalVisible}
        onClose={() => setEditModalVisible(false)}
        onSaved={refreshAll}
      />
    </PageContainer>
  );
}

export default Dashboard;
