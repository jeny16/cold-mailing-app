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
} from 'antd';
import {
  PlayCircleOutlined,
  PauseCircleOutlined,
  RedoOutlined,
  ClockCircleOutlined,
  CheckCircleOutlined,
  WarningOutlined,
  CloseCircleOutlined,
  ReloadOutlined,
  DeleteOutlined,
  SafetyCertificateOutlined,
  ClearOutlined,
  InboxOutlined,
} from '@ant-design/icons';
import { Select } from 'antd';
import { CustomTable } from '../components/CustomTable';
import { QueueAPI } from '../services/api';

const { Title, Text } = Typography;

export function EmailQueue() {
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
  const dailyLimit = queueData?.dailyLimit || 20;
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
      render: (text) => <strong>{text}</strong>,
    },
    {
      title: 'Role',
      dataIndex: 'role',
      key: 'role',
    },
    {
      title: 'Recipient HR Email',
      dataIndex: 'hrEmail',
      key: 'hrEmail',
    },
    {
      title: 'Location',
      dataIndex: 'location',
      key: 'location',
      render: (loc, r) => (
        <span>
          {loc || '—'} {r.remote ? <Tag color="purple">Remote</Tag> : null}
        </span>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status) => (
        <Tag color={status === 'SENDING' ? 'processing' : 'blue'}>
          {status}
        </Tag>
      ),
    },
    {
      title: 'Action',
      key: 'action',
      width: 140,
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
            <Text orientation="horizontal" type="danger" style={{ fontSize: 13 }}>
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
          <Space orientation="horizontal" size="small">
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
    { title: 'Moved to bin', dataIndex: 'updatedAt', key: 'updatedAt', render: (date) => date ? new Date(date).toLocaleString() : '—' },
    { title: 'Reason', dataIndex: 'lastError', key: 'lastError', render: (reason) => reason || 'Moved out of queue' },
    {
      title: 'Action', key: 'action', width: 150,
      render: (_, record) => (
        <Button size="small" type="primary" icon={<RedoOutlined />} onClick={() => handleRestoreDebounced(record._id)}>
          Restore to queue
        </Button>
      ),
    },
  ];


  return (
    <div>
      <div className="page-header">
        <div>
          <Title level={3} style={{ margin: 0 }}>
            Dispatch Queue & Rate Limiter
          </Title>
          <Text type="secondary">
            Controls sequential email delivery, rate limiting delays, and automatic daily volume protection.
          </Text>
        </div>

        <Space>
          <Button icon={<ReloadOutlined />} onClick={() => fetchQueue(false)} loading={loading}>
            Refresh
          </Button>

          <Button
            icon={<SafetyCertificateOutlined />}
            onClick={handleVerifyQueue}
            loading={verifyingQueue}
            style={{ borderColor: '#52c41a', color: '#389e0d' }}
          >
            Verify DNS & Purge Invalid
          </Button>

          {isRunning ? (
            <Button
              danger
              icon={<PauseCircleOutlined />}
              onClick={handlePauseQueue}
              loading={actionLoading}
            >
              PAUSE QUEUE
            </Button>
          ) : (
            <Button
              type="primary"
              icon={<PlayCircleOutlined />}
              onClick={handleStartQueue}
              loading={actionLoading}
            >
              START SENDING QUEUE
            </Button>
          )}
        </Space>
      </div>

      {queueData?.scheduledCount > 0 && (
        <Alert
          type="info"
          showIcon
          icon={<ClockCircleOutlined style={{ color: '#1677ff' }} />}
          message="⏰ Automated Morning Dispatch Scheduled: 9:00 AM IST"
          description={`There are ${queueData.scheduledCount} application(s) scheduled for automatic delivery at 9:00 AM IST (Monday, Nov 2, 2026). The automated background scheduler will safely dispatch them sequentially.`}
          style={{ marginBottom: 18, border: '1px solid #91caff', background: '#e6f4ff' }}
        />
      )}

      <Alert
        type="info"
        showIcon
        icon={<SafetyCertificateOutlined style={{ color: '#52c41a' }} />}
        message="Active DNS MX Pre-Check & Protection"
        description="All recipient domains are verified before sending. Addresses with broken or failing DNS (such as SERVFAIL, NXDOMAIN, or missing MX mail servers) are automatically blocked and purged from the queue to protect your sender reputation and prevent Gmail 48-hour retry loops."
        style={{ marginBottom: 18 }}
      />

      {sentToday >= dailyLimit && (
        <Alert
          type="error"
          showIcon
          icon={<CloseCircleOutlined />}
          message="Daily Sending Limit Reached"
          description={`You have reached your daily quota of ${dailyLimit} applications. Queue is paused until tomorrow to protect your sender reputation.`}
          style={{ marginBottom: 20 }}
        />
      )}

      {/* Control Banner */}
      <Card style={{ marginBottom: 24, borderRadius: 12 }}>
        <Row gutter={[24, 24]} align="middle">
          <Col xs={24} md={8}>
            <Text type="secondary" style={{ fontSize: 13, textTransform: 'uppercase' }}>
              Queue Engine Status
            </Text>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 6 }}>
              <Tag
                color={isRunning ? 'green' : isPaused ? 'orange' : 'default'}
                style={{ fontSize: 15, padding: '4px 12px', fontWeight: 600 }}
              >
                {queueData?.state || 'IDLE'}
              </Tag>
              <div>
                <Text strong style={{ display: 'block' }}>
                  {isRunning ? 'Actively Sending' : isPaused ? 'Paused by User' : 'Queue Idle'}
                </Text>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Delay between sends: {queueData?.minDelaySeconds || 10}s - {queueData?.maxDelaySeconds || 30}s
                </Text>
              </div>
            </div>
          </Col>

          <Col xs={24} md={10}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
              <Text type="secondary">Daily Send Progress</Text>
              <Text strong>
                {sentToday} of {dailyLimit} sent today ({queueData?.remainingToday || 0} remaining)
              </Text>
            </div>
            <Progress
              percent={progressPercent}
              status={progressPercent >= 100 ? 'exception' : 'active'}
              strokeColor={{
                '0%': '#1890ff',
                '100%': progressPercent >= 100 ? '#ff4d4f' : '#52c41a',
              }}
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
      </Card>

      {/* Queue and holding bin */}
      <Card style={{ borderRadius: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginBottom: 12 }}>
          <Select
            allowClear
            showSearch
            placeholder="Select company to remove from queue"
            value={selectedCompany}
            onChange={setSelectedCompany}
            options={[...new Set((queueData?.queuedJobs || []).map((job) => job.company))]
              .filter(Boolean)
              .sort((a, b) => a.localeCompare(b))
              .map((company) => ({ value: company, label: company }))}
            style={{ width: 300, maxWidth: '100%' }}
          />
          <Popconfirm
            title="Move this company’s queued mail to the bin?"
            description="All queued jobs for this company will be removed from sending and shown in the Debounced Mail Bin."
            onConfirm={handleRemoveCompany}
            okText="Move to bin"
            cancelText="Cancel"
            okButtonProps={{ danger: true, disabled: !selectedCompany }}
          >
            <Button danger icon={<InboxOutlined />} disabled={!selectedCompany}>
              Remove company from queue
            </Button>
          </Popconfirm>
        </div>
        <Tabs
          defaultActiveKey="queued"
          items={[
            {
              key: 'queued',
              label: (
                <span>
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
                    pageSizeOptions: ['8', '10', '20', '50', '100'],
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
                <span>
                  <CloseCircleOutlined style={{ color: '#f5222d' }} /> Failed Delivery (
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
                      pageSizeOptions: ['8', '10', '20', '50', '100'],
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
                <span>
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
                    style={{ marginBottom: 12 }}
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
                      pageSizeOptions: ['8', '10', '20', '50', '100'],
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
      </Card>

    </div>
  );
}

export default EmailQueue;
