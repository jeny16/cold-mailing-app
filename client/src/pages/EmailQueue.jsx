import React, { useState, useEffect } from 'react';
import {
  Card,
  Button,
  Space,
  Tag,
  Typography,
  Row,
  Col,
  Progress,
  Alert,
  message,
  notification,
  Tabs,
  Popconfirm,
  Tooltip,
  Select,
} from 'antd';
import {
  PlayCircleOutlined,
  PauseCircleOutlined,
  RedoOutlined,
  ClockCircleOutlined,
  CheckCircleOutlined,
  SafetyCertificateOutlined,
  CloseCircleOutlined,
  ReloadOutlined,
  DeleteOutlined,
  ClearOutlined,
  InboxOutlined,
  ThunderboltOutlined,
  MailOutlined,
} from '@ant-design/icons';
import { CustomTable } from '../components/CustomTable';
import { PageContainer, PageHeader } from '../components/ui/PageLayout';
import { QueueAPI } from '../services/api';
import { BellOutlined, BellFilled } from '@ant-design/icons';
import { useNotificationSettings, showBrowserNotification } from '../services/notifications';

const { Title, Text } = Typography;

export function EmailQueue() {
  const notif = useNotificationSettings();
  const [queueData, setQueueData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [verifyingQueue, setVerifyingQueue] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState();

  // Tab-specific pagination states
  const [queuedPage, setQueuedPage] = useState(1);
  const [queuedPageSize, setQueuedPageSize] = useState(10);
  const [failedPage, setFailedPage] = useState(1);
  const [failedPageSize, setFailedPageSize] = useState(10);
  const [debouncedPage, setDebouncedPage] = useState(1);
  const [debouncedPageSize, setDebouncedPageSize] = useState(10);

  const fetchQueue = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const data = await QueueAPI.getStatus();
      setQueueData(data);
    } catch (err) {
      console.error('Failed to load queue:', err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchQueue(false);
    const interval = setInterval(() => {
      fetchQueue(true);
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  const handleStartQueue = async () => {
    try {
      setActionLoading(true);
      await QueueAPI.startQueue();
      message.success('Queue started!');
      fetchQueue(true);
    } catch (err) {
      message.error(err.response?.data?.error || 'Failed to start queue');
    } finally {
      setActionLoading(false);
    }
  };

  const handlePauseQueue = async () => {
    try {
      setActionLoading(true);
      await QueueAPI.pauseQueue();
      message.info('Queue paused.');
      fetchQueue(true);
    } catch (err) {
      message.error('Failed to pause queue');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRemoveJob = async (jobId) => {
    try {
      await QueueAPI.removeFromQueue(jobId, 'Removed from queue by user');
      message.success('Job removed from queue');
      fetchQueue(true);
    } catch (err) {
      message.error(err.response?.data?.error || 'Failed to remove job');
    }
  };

  const handleVerifyQueue = async () => {
    try {
      setVerifyingQueue(true);
      const res = await QueueAPI.verifyQueue();
      if (res.removedCount > 0) {
        notification.warning({
          message: 'Invalid Emails Purged from Queue',
          description: `Checked ${res.totalChecked} queued email(s). Automatically removed ${res.removedCount} invalid domain(s) (e.g. DNS SERVFAIL or missing MX) so they will not be sent.`,
          duration: 6,
        });
      } else {
        message.success(`Verified ${res.totalChecked} queued email(s) — all have active MX mail servers!`);
      }
      fetchQueue(true);
    } catch (err) {
      message.error(err.response?.data?.error || 'Failed to verify queue');
    } finally {
      setVerifyingQueue(false);
    }
  };

  const handleRetryJob = async (jobId) => {
    try {
      await QueueAPI.retryJob(jobId);
      message.success('Job requeued for sending');
      fetchQueue(true);
    } catch (err) {
      message.error(err.response?.data?.error || 'Failed to retry job');
    }
  };

  const handleRetryAll = async () => {
    try {
      const res = await QueueAPI.retryAll();
      if (res.bouncedCount > 0) {
        notification.info({
          message: 'Retry Completed with DNS Filter',
          description: `Requeued ${res.modifiedCount} valid job(s). Permanently marked ${res.bouncedCount} dead domains as BOUNCED.`,
        });
      } else {
        message.success(`Requeued ${res.modifiedCount} failed job(s)`);
      }
      fetchQueue(true);
    } catch (err) {
      message.error('Failed to retry all jobs');
    }
  };

  const handleDismissFailed = async (jobId) => {
    try {
      await QueueAPI.dismissFailed(jobId);
      message.info('Failed job dismissed');
      fetchQueue(true);
    } catch (err) {
      message.error(err.response?.data?.error || 'Failed to dismiss job');
    }
  };

  const handleDismissAllFailed = async () => {
    try {
      const res = await QueueAPI.dismissAllFailed();
      message.info(`Dismissed ${res.dismissedCount} failed jobs`);
      fetchQueue(true);
    } catch (err) {
      message.error('Failed to dismiss all failed jobs');
    }
  };

  const handleRestoreDebounced = async (jobId) => {
    try {
      await QueueAPI.restoreDebounced(jobId);
      message.success('Mail restored to the send queue');
      fetchQueue(true);
    } catch (err) {
      message.error(err.response?.data?.error || 'Failed to restore mail');
    }
  };

  const handleRemoveCompany = async () => {
    if (!selectedCompany) return;
    try {
      const result = await QueueAPI.removeCompanyFromQueue(selectedCompany);
      message.success(`Moved ${result.removedCount} queued job(s) for ${selectedCompany} to the Debounced Mail Bin`);
      setSelectedCompany(undefined);
      fetchQueue(true);
    } catch (err) {
      message.error(err.response?.data?.error || 'Failed to remove company mail from queue');
    }
  };

  const isRunning = queueData?.state === 'RUNNING';
  const isPaused = queueData?.state === 'PAUSED';
  const sentToday = queueData?.sentToday || 0;
  const dailyLimit = queueData?.dailyLimit || 100;
  const progressPercent = Math.min(100, Math.round((sentToday / dailyLimit) * 100));

  const queuedTotal = queueData?.queuedJobs?.length || 0;
  const failedTotal = queueData?.failedJobs?.length || 0;
  const debouncedTotal = queueData?.debouncedJobs?.length || 0;

  const safeQueuedPage = Math.min(queuedPage, Math.max(1, Math.ceil(queuedTotal / queuedPageSize) || 1));
  const safeFailedPage = Math.min(failedPage, Math.max(1, Math.ceil(failedTotal / failedPageSize) || 1));
  const safeDebouncedPage = Math.min(debouncedPage, Math.max(1, Math.ceil(debouncedTotal / debouncedPageSize) || 1));

  const isDnsOrPermanentFailure = (err = '') => {
    const s = (err || '').toLowerCase();
    return (
      s.includes('dns error') ||
      s.includes('servfail') ||
      s.includes('nxdomain') ||
      s.includes('no mx') ||
      s.includes('user does not exist') ||
      s.includes('address not found') ||
      s.includes('550 5.1.1')
    );
  };

  const queuedColumns = [
    {
      title: 'Company',
      dataIndex: 'company',
      key: 'company',
      width: 220,
      render: (text, record) => (
        <div>
          <strong style={{ color: '#132e27', fontSize: 13, display: 'block' }}>{text}</strong>
          {record.jobUrl ? (
            <a
              href={record.jobUrl}
              target="_blank"
              rel="noreferrer"
              style={{ fontSize: 11, color: '#0f766e', display: 'inline-flex', alignItems: 'center', gap: 3, marginTop: 2 }}
            >
              Job Posting ↗
            </a>
          ) : null}
        </div>
      ),
    },
    {
      title: 'Role',
      dataIndex: 'role',
      key: 'role',
      render: (role) => (
        <Text strong style={{ color: '#253d36', fontSize: 13 }}>
          {role}
        </Text>
      ),
    },
    {
      title: 'Recipient HR Email',
      dataIndex: 'hrEmail',
      key: 'hrEmail',
      width: 260,
      render: (email) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <MailOutlined style={{ color: '#0f766e', fontSize: 13 }} />
          <Text copyable={{ text: email }} style={{ fontSize: 13, color: '#0f766e', fontWeight: 500 }}>
            {email}
          </Text>
        </div>
      ),
    },
    {
      title: 'Location',
      dataIndex: 'location',
      key: 'location',
      width: 190,
      render: (loc, r) => (
        <Space size={4} wrap>
          <span style={{ fontSize: 12 }}>{loc || '—'}</span>
          {r.remote ? <Tag color="purple">Remote</Tag> : <Tag color="cyan">On-site</Tag>}
        </Space>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 170,
      render: (status, r) => (
        <Space size={4} wrap>
          <Tag color={status === 'SENDING' ? 'processing' : 'blue'} style={{ fontWeight: 600 }}>
            {status}
          </Tag>
          {r.scheduledAt && (
            <Tag color="geekblue" style={{ fontSize: 11 }}>
              ⏰ 9:00 AM IST
            </Tag>
          )}
        </Space>
      ),
    },
    {
      title: 'Action',
      key: 'action',
      width: 120,
      align: 'center',
      render: (_, record) => (
        <Popconfirm
          title="Remove from queue?"
          description={`Remove application for ${record.company} from the dispatch queue?`}
          onConfirm={() => handleRemoveJob(record._id)}
          okText="Remove"
          cancelText="Cancel"
          okButtonProps={{ danger: true }}
        >
          <Button size="small" danger icon={<DeleteOutlined />}>
            Remove
          </Button>
        </Popconfirm>
      ),
    },
  ];

  const failedColumns = [
    {
      title: 'Company',
      dataIndex: 'company',
      key: 'company',
      render: (text) => <strong>{text}</strong>,
    },
    {
      title: 'Role',
      dataIndex: 'role',
      key: 'role',
    },
    {
      title: 'HR Email',
      dataIndex: 'hrEmail',
      key: 'hrEmail',
    },
    {
      title: 'Retries',
      dataIndex: 'retryCount',
      key: 'retryCount',
      render: (cnt) => <Tag color={cnt >= 3 ? 'red' : 'orange'}>{cnt} / 3</Tag>,
    },
    {
      title: 'Failure Reason',
      dataIndex: 'lastError',
      key: 'lastError',
      render: (err) => {
        const isDns = isDnsOrPermanentFailure(err);
        return (
          <Space direction="vertical" size={2}>
            <Text type="danger" style={{ fontSize: 13 }}>
              {err || 'Delivery failed'}
            </Text>
            {isDns && <Tag color="error">Invalid Domain / DNS Error</Tag>}
          </Space>
        );
      },
    },
    {
      title: 'Action',
      key: 'action',
      width: 180,
      render: (_, record) => {
        const cannotRetry = isDnsOrPermanentFailure(record.lastError);
        return (
          <Space size="small">
            <Tooltip
              title={
                cannotRetry
                  ? 'Cannot retry: recipient domain has no valid MX records or address does not exist'
                  : 'Retry delivery'
              }
            >
              <Button
                size="small"
                type="primary"
                icon={<RedoOutlined />}
                disabled={cannotRetry}
                onClick={() => handleRetryJob(record._id)}
              >
                Retry
              </Button>
            </Tooltip>
            <Button
              size="small"
              icon={<DeleteOutlined />}
              onClick={() => handleDismissFailed(record._id)}
            >
              Dismiss
            </Button>
          </Space>
        );
      },
    },
  ];

  const debouncedColumns = [
    { title: 'Company', dataIndex: 'company', key: 'company', render: (text) => <strong>{text}</strong> },
    { title: 'Role', dataIndex: 'role', key: 'role' },
    { title: 'Recipient Email', dataIndex: 'hrEmail', key: 'hrEmail' },
    { title: 'Location', dataIndex: 'location', key: 'location', render: (loc) => loc || '—' },
    { title: 'Moved to bin', dataIndex: 'updatedAt', key: 'updatedAt', render: (date) => (date ? new Date(date).toLocaleString() : '—') },
    { title: 'Reason', dataIndex: 'lastError', key: 'lastError', render: (reason) => reason || 'Moved out of queue' },
    {
      title: 'Action',
      key: 'action',
      width: 160,
      render: (_, record) => (
        <Button size="small" type="primary" icon={<RedoOutlined />} onClick={() => handleRestoreDebounced(record._id)}>
          Restore to queue
        </Button>
      ),
    },
  ];

  const companyFilterOptions = [...new Set((queueData?.queuedJobs || []).map((job) => job.company))]
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b))
    .map((company) => ({ value: company, label: company }));

  const tabBarExtra = (
    <div className="queue-company-filter">
      <Select
        allowClear
        showSearch
        placeholder="Filter or remove by company..."
        value={selectedCompany}
        onChange={setSelectedCompany}
        options={companyFilterOptions}
        style={{ width: 240 }}
      />
      <Popconfirm
        title="Move company to bin?"
        description="All queued jobs for this company will be removed from dispatch and placed into the Debounced Mail Bin."
        onConfirm={handleRemoveCompany}
        okText="Move to bin"
        cancelText="Cancel"
        okButtonProps={{ danger: true, disabled: !selectedCompany }}
      >
        <Button danger icon={<InboxOutlined />} disabled={!selectedCompany}>
          Move to Bin
        </Button>
      </Popconfirm>
    </div>
  );

  return (
    <PageContainer>
      {/* Page Header */}
      <PageHeader
        eyebrow="OUTBOUND DISPATCH"
        title="Dispatch Queue & Rate Limiter"
        badge={`${queuedTotal} Queued`}
        subtitle="Sequential outreach engine with rate-limiting delays, automatic volume protection, and pre-send DNS security."
        actions={
          <>
            {notif.permission !== 'unsupported' && (
              <Tooltip
                title={
                  notif.permission === 'denied'
                    ? 'Notifications are blocked. Allow them in your browser site settings.'
                    : notif.active
                    ? 'Click to turn off browser notifications'
                    : 'Get alerts for sent emails, replies, bounces and queue changes'
                }
              >
                <Button
                  icon={notif.active ? <BellFilled /> : <BellOutlined />}
                  disabled={notif.permission === 'denied'}
                  onClick={async () => {
                    if (notif.active) return notif.disable();
                    if ((await notif.enable()) === 'granted') {
                      showBrowserNotification('Notifications enabled', {
                        body: "You'll be alerted about replies, bounces and queue activity.",
                        tag: 'jenyos-test',
                      });
                    }
                  }}
                >
                  {notif.active ? 'Notifications on' : 'Enable notifications'}
                </Button>
              </Tooltip>
            )}

            <Button icon={<ReloadOutlined />} onClick={() => fetchQueue(false)} loading={loading}>
              Refresh
            </Button>

            <Button
              icon={<SafetyCertificateOutlined />}
              onClick={handleVerifyQueue}
              loading={verifyingQueue}
            >
              Verify DNS & Purge Invalid
            </Button>

            {isRunning ? (
              <Button
                danger
                type="primary"
                icon={<PauseCircleOutlined />}
                onClick={handlePauseQueue}
                loading={actionLoading}
              >
                Pause Queue
              </Button>
            ) : (
              <Button
                type="primary"
                icon={<PlayCircleOutlined />}
                onClick={handleStartQueue}
                loading={actionLoading}
              >
                Start Sending Queue
              </Button>
            )}
          </>
        }
      />

      {/* Morning Campaign Dispatch Strip */}
      {queueData?.scheduledCount > 0 && (
        <div className="queue-hub-card">
          <div className="queue-hub-top">
            <div className="queue-hub-badges">
              <span className="queue-pulse-badge">
                <ClockCircleOutlined /> SCHEDULED DISPATCH
              </span>
              <Text strong style={{ fontSize: 14, color: '#132e27' }}>
                Monday, Nov 2, 2026 @ 9:00 AM IST
              </Text>
            </div>
            <Tag color="success" style={{ padding: '3px 10px', borderRadius: 12, fontWeight: 600 }}>
              <SafetyCertificateOutlined /> 100% MX Mailservers Verified
            </Tag>
          </div>

          <div className="queue-hub-desc">
            There are <strong>{queueData.scheduledCount} verified applications</strong> scheduled for automatic morning delivery. The background queue scheduler will safely dispatch them sequentially with human-like delays to safeguard Gmail deliverability.
          </div>

          <div className="queue-metrics-strip">
            <div className="queue-metric-box">
              <span className="box-label">Applications Ready</span>
              <span className="box-value">{queueData.scheduledCount} Jobs</span>
            </div>
            <div className="queue-metric-box">
              <span className="box-label">Delivery Jitter Delay</span>
              <span className="box-value">{queueData.minDelaySeconds || 5}s – {queueData.maxDelaySeconds || 15}s</span>
            </div>
            <div className="queue-metric-box">
              <span className="box-label">Daily Sending Quota</span>
              <span className="box-value">{dailyLimit} Emails/Day</span>
            </div>
            <div className="queue-metric-box">
              <span className="box-label">Dispatched Today</span>
              <span className="box-value">{sentToday} Sent</span>
            </div>
          </div>
        </div>
      )}

      {/* Daily limit alert */}
      {sentToday >= dailyLimit && (
        <Alert
          type="error"
          showIcon
          icon={<CloseCircleOutlined />}
          message="Daily Sending Limit Reached"
          description={`You have reached your daily quota of ${dailyLimit} applications. Queue is paused until tomorrow to protect your sender reputation.`}
          style={{ marginBottom: 20, borderRadius: 12 }}
        />
      )}

      {/* Queue Engine Card */}
      <div className="queue-engine-card">
        <Row gutter={[24, 20]} align="middle">
          <Col xs={24} md={8}>
            <Text type="secondary" style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600 }}>
              Queue Engine Status
            </Text>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 6 }}>
              <Tag
                color={isRunning ? 'green' : isPaused ? 'orange' : 'default'}
                style={{ fontSize: 13, padding: '3px 12px', fontWeight: 700, borderRadius: 16 }}
              >
                {queueData?.state || 'IDLE'}
              </Tag>
              <div>
                <Text strong style={{ display: 'block', fontSize: 14 }}>
                  {isRunning ? 'Actively Sending' : isPaused ? 'Paused by User' : 'Queue Idle'}
                </Text>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Throttle: {queueData?.minDelaySeconds || 5}s - {queueData?.maxDelaySeconds || 15}s between emails
                </Text>
              </div>
            </div>
          </Col>

          <Col xs={24} md={10}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <Text type="secondary" style={{ fontSize: 12, fontWeight: 500 }}>Daily Send Progress</Text>
              <Text strong style={{ fontSize: 12 }}>
                {sentToday} of {dailyLimit} sent ({queueData?.remainingToday || dailyLimit - sentToday} remaining)
              </Text>
            </div>
            <Progress
              percent={progressPercent}
              status={progressPercent >= 100 ? 'exception' : 'active'}
              strokeColor={{
                '0%': '#0f766e',
                '100%': progressPercent >= 100 ? '#ef4444' : '#14b8a6',
              }}
              style={{ margin: 0 }}
            />
          </Col>

          <Col xs={24} md={6} style={{ textAlign: 'right' }}>
            <Space direction="vertical" style={{ width: '100%' }}>
              <Button
                block
                type={isRunning ? 'default' : 'primary'}
                danger={isRunning}
                icon={isRunning ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
                onClick={isRunning ? handlePauseQueue : handleStartQueue}
                loading={actionLoading}
                style={!isRunning ? { background: '#0f766e', borderColor: '#0f766e' } : {}}
              >
                {isRunning ? 'Pause Sending' : 'Start Queue'}
              </Button>

              {queueData?.failedJobs?.length > 0 && (
                <Button block icon={<RedoOutlined />} onClick={handleRetryAll}>
                  Retry Valid Failed ({queueData.failedJobs.length})
                </Button>
              )}
            </Space>
          </Col>
        </Row>
      </div>

      {/* Queue and holding bin table card */}
      <div className="queue-table-card">
        <Tabs
          defaultActiveKey="queued"
          tabBarExtraContent={tabBarExtra}
          items={[
            {
              key: 'queued',
              label: (
                <span style={{ fontWeight: 600, fontSize: 13 }}>
                  <ClockCircleOutlined /> Queued & In Progress (
                  {queueData?.queuedJobs?.length || 0})
                </span>
              ),
              children: (
                <CustomTable
                  dataSource={queueData?.queuedJobs || []}
                  columns={queuedColumns}
                  rowKey="_id"
                  loading={loading}
                  pagination={{
                    current: safeQueuedPage,
                    pageSize: queuedPageSize,
                    total: queuedTotal,
                    showSizeChanger: true,
                    pageSizeOptions: ['10', '20', '35', '50'],
                    onChange: (p, ps) => {
                      setQueuedPage(p);
                      setQueuedPageSize(ps);
                    },
                  }}
                  locale={{ emptyText: 'No jobs waiting in queue. Approve jobs in Review page first.' }}
                />
              ),
            },
            {
              key: 'failed',
              label: (
                <span style={{ fontWeight: 600, fontSize: 13 }}>
                  <CloseCircleOutlined style={{ color: '#ef4444' }} /> Failed Delivery (
                  {queueData?.failedJobs?.length || 0})
                </span>
              ),
              children: (
                <div>
                  {queueData?.failedJobs?.length > 0 && (
                    <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                      <Button icon={<RedoOutlined />} onClick={handleRetryAll}>
                        Retry Valid Failed
                      </Button>
                      <Button danger icon={<ClearOutlined />} onClick={handleDismissAllFailed}>
                        Dismiss All Failed
                      </Button>
                    </div>
                  )}
                  <CustomTable
                    dataSource={queueData?.failedJobs || []}
                    columns={failedColumns}
                    rowKey="_id"
                    loading={loading}
                    pagination={{
                      current: safeFailedPage,
                      pageSize: failedPageSize,
                      total: failedTotal,
                      showSizeChanger: true,
                      pageSizeOptions: ['10', '20', '50'],
                      onChange: (p, ps) => {
                        setFailedPage(p);
                        setFailedPageSize(ps);
                      },
                    }}
                    locale={{ emptyText: 'No failed deliveries.' }}
                  />
                </div>
              ),
            },
            {
              key: 'debounced',
              label: (
                <span style={{ fontWeight: 600, fontSize: 13 }}>
                  <InboxOutlined /> Debounced Mail Bin ({queueData?.debouncedJobs?.length || 0})
                </span>
              ),
              children: (
                <>
                  <Alert
                    type="warning"
                    showIcon
                    message="Mail held out of the sending queue"
                    description="These jobs will not be sent while they are in this bin. Restore any mail you want to send."
                    style={{ marginBottom: 16, borderRadius: 10 }}
                  />
                  <CustomTable
                    dataSource={queueData?.debouncedJobs || []}
                    columns={debouncedColumns}
                    rowKey="_id"
                    loading={loading}
                    pagination={{
                      current: safeDebouncedPage,
                      pageSize: debouncedPageSize,
                      total: debouncedTotal,
                      showSizeChanger: true,
                      pageSizeOptions: ['10', '20', '50', '100'],
                      onChange: (p, ps) => {
                        setDebouncedPage(p);
                        setDebouncedPageSize(ps);
                      },
                    }}
                    locale={{ emptyText: 'The Debounced Mail Bin is empty.' }}
                  />
                </>
              ),
            },
          ]}
        />
      </div>
    </PageContainer>
  );
}

export default EmailQueue;
