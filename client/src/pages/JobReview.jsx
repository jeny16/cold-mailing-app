import React, { useState, useEffect } from 'react';
import {
  Button,
  Input,
  Select,
  Tag,
  message,
  Typography,
  Tooltip,
  Popconfirm,
} from 'antd';
import {
  SearchOutlined,
  CheckOutlined,
  CloseOutlined,
  EditOutlined,
  EyeOutlined,
  DeleteOutlined,
  WarningOutlined,
  LinkOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import {
  PageContainer,
  PageHeader,
  FilterToolbar,
} from '../components/ui/PageLayout';
import { CustomTable } from '../components/CustomTable';
import { JobsAPI } from '../services/api';
import { JobDetailModal } from '../components/JobDetailModal';
import { EmailPreviewModal } from '../components/EmailPreviewModal';
import { EditJobModal } from '../components/EditJobModal';

const { Text } = Typography;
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

export function JobReview({ onSendTestTrigger }) {
  const [jobs, setJobs] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  // Filters & Pagination
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);

  // Modals state
  const [detailJob, setDetailJob] = useState(null);
  const [detailContact, setDetailContact] = useState(null);
  const [detailVisible, setDetailVisible] = useState(false);

  const [previewData, setPreviewData] = useState(null);
  const [previewVisible, setPreviewVisible] = useState(false);

  const [editingJob, setEditingJob] = useState(null);
  const [editVisible, setEditVisible] = useState(false);

  const fetchJobs = async () => {
    try {
      setLoading(true);
      const params = {
        page,
        limit: pageSize,
        search: search.trim() || undefined,
        status: statusFilter !== 'ALL' ? statusFilter : undefined,
      };
      const data = await JobsAPI.getJobs(params);
      setJobs(data.jobs || []);
      setTotal(data.total || 0);
    } catch (err) {
      message.error(err.response?.data?.error || 'Failed to load jobs');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs();
  }, [page, pageSize, statusFilter]);

  const handleSearch = () => {
    setPage(1);
    fetchJobs();
  };

  const handleApprove = async (id) => {
    try {
      await JobsAPI.approveJob(id);
      message.success('Job approved and ready for sending queue.');
      fetchJobs();
      if (detailVisible && detailJob?._id === id) {
        setDetailJob((prev) => ({ ...prev, status: 'APPROVED' }));
      }
    } catch (err) {
      message.error(err.response?.data?.error || 'Failed to approve');
    }
  };

  const handleSkip = async (id) => {
    try {
      await JobsAPI.skipJob(id);
      message.info('Job marked as skipped');
      fetchJobs();
      if (detailVisible && detailJob?._id === id) {
        setDetailJob((prev) => ({ ...prev, status: 'SKIPPED' }));
      }
    } catch (err) {
      message.error(err.response?.data?.error || 'Failed to skip');
    }
  };

  const handleDelete = async (id) => {
    try {
      await JobsAPI.deleteJob(id);
      message.success('Job listing removed');
      fetchJobs();
      if (detailVisible) setDetailVisible(false);
    } catch (err) {
      message.error(err.response?.data?.error || 'Failed to delete');
    }
  };

  const handleBatchApprove = async () => {
    if (selectedRowKeys.length === 0) return;
    try {
      const res = await JobsAPI.batchApprove(selectedRowKeys);
      message.success(`Approved ${res.modifiedCount} job(s)!`);
      setSelectedRowKeys([]);
      fetchJobs();
    } catch (err) {
      message.error('Failed batch approval');
    }
  };

  const handleBatchSkip = async () => {
    if (selectedRowKeys.length === 0) return;
    try {
      const res = await JobsAPI.batchSkip(selectedRowKeys);
      message.info(`Skipped ${res.modifiedCount} job(s)`);
      setSelectedRowKeys([]);
      fetchJobs();
    } catch (err) {
      message.error('Failed batch skip');
    }
  };

  const handleBatchDelete = async () => {
    if (selectedRowKeys.length === 0) return;
    try {
      const res = await JobsAPI.batchDelete(selectedRowKeys);
      message.success(`Deleted ${res.deletedCount} job(s)`);
      setSelectedRowKeys([]);
      fetchJobs();
    } catch (err) {
      message.error('Failed batch deletion');
    }
  };

  const openDetail = async (record) => {
    try {
      const full = await JobsAPI.getJobById(record._id);
      setDetailJob(full.job);
      setDetailContact(full.contact);
      setDetailVisible(true);
    } catch (err) {
      setDetailJob(record);
      setDetailVisible(true);
    }
  };

  const openPreview = async (record) => {
    try {
      const preview = await JobsAPI.previewEmail(record._id);
      setPreviewData(preview);
      setPreviewVisible(true);
    } catch (err) {
      message.error('Could not preview email');
    }
  };

  const openEdit = (record) => {
    setEditingJob(record);
    setEditVisible(true);
  };

  const columns = [
    {
      title: 'Company',
      dataIndex: 'company',
      key: 'company',
      sorter: (a, b) => a.company.localeCompare(b.company),
      render: (text, record) => {
        const initials = getCompanyInitials(text);
        const bgGradient = getAvatarGradient(text);
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
            <div className="company-avatar" style={{ background: bgGradient }}>
              {initials}
            </div>
            <div>
              <a
                onClick={() => openDetail(record)}
                style={{ fontWeight: 700, color: 'var(--text-primary)' }}
              >
                {text}
              </a>
              {record.isDuplicate && (
                <div style={{ marginTop: 2 }}>
                  <Tooltip title={record.duplicateReason || 'Potential duplicate contact/listing'}>
                    <Tag
                      color="warning"
                      icon={<WarningOutlined />}
                      style={{ fontSize: 11, padding: '0 5px', margin: 0 }}
                    >
                      Duplicate
                    </Tag>
                  </Tooltip>
                </div>
              )}
            </div>
          </div>
        );
      },
    },
    {
      title: 'Role',
      dataIndex: 'role',
      key: 'role',
      render: (text, record) => (
        <div>
          <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{text}</span>
          {record.personalizationReason && (
            <div style={{ marginTop: 4 }}>
              <Tooltip title={record.personalizationReason}>
                <Tag
                  color="blue"
                  style={{
                    fontSize: 11,
                    cursor: 'help',
                    maxWidth: 220,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    margin: 0,
                  }}
                >
                  Tailored Pitch
                </Tag>
              </Tooltip>
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Fit Score',
      dataIndex: 'jobFitScore',
      key: 'jobFitScore',
      sorter: (a, b) => (a.jobFitScore || 0) - (b.jobFitScore || 0),
      render: (score, record) => {
        const val = score || 0;
        const color = val >= 75 ? 'success' : val >= 50 ? 'warning' : 'default';
        return (
          <Tooltip
            title={
              <div>
                <div style={{ fontWeight: 600, marginBottom: 4 }}>Job Fit: {val}%</div>
                {(record.jobFitReasons || []).map((r, i) => (
                  <div key={i} style={{ fontSize: 11 }}>
                    • {r}
                  </div>
                ))}
              </div>
            }
          >
            <Tag
              color={color}
              style={{ borderRadius: 999, fontWeight: 700, cursor: 'pointer', margin: 0 }}
            >
              {val > 0 ? `${val}% Match` : '—'}
            </Tag>
          </Tooltip>
        );
      },
    },
    {
      title: 'HR Contact',
      key: 'hr',
      render: (_, record) => {
        const isUnverified =
          !record.hrEmail || record.contactVerification?.status === 'unverified';
        return (
          <div>
            <div style={{ color: 'var(--text-primary)', fontWeight: 500 }}>
              {record.hrName ? record.hrName : <Text type="secondary">Hiring Team</Text>}
            </div>
            {record.hrEmail ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {record.hrEmail}
                </Text>
                {isUnverified && (
                  <Tag color="warning" style={{ fontSize: 10, padding: '0 5px', margin: 0 }}>
                    Unverified
                  </Tag>
                )}
              </div>
            ) : (
              <Tag color="volcano" style={{ fontSize: 11, padding: '0 6px', marginTop: 3 }}>
                No Email
              </Tag>
            )}
          </div>
        );
      },
    },
    {
      title: 'Location',
      dataIndex: 'location',
      key: 'location',
      render: (loc, record) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span>{loc || '—'}</span>
          {record.remote && (
            <Tag color="purple" style={{ margin: 0 }}>
              Remote
            </Tag>
          )}
        </div>
      ),
    },
    {
      title: 'Source',
      dataIndex: 'source',
      key: 'source',
      render: (source) => <Tag style={{ margin: 0 }}>{source || 'AI'}</Tag>,
    },
    {
      title: 'Job Link',
      dataIndex: 'jobUrl',
      key: 'jobUrl',
      render: (url) =>
        url ? (
          <a href={url} target="_blank" rel="noreferrer" style={{ color: 'var(--brand-text)', fontWeight: 600 }}>
            <LinkOutlined /> View
          </a>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status, record) => {
        const color =
          status === 'SENT' || status === 'EMAIL_SENT'
            ? 'success'
            : status === 'APPROVED'
            ? 'processing'
            : status === 'QUEUED'
            ? 'cyan'
            : status === 'FAILED' || status === 'BOUNCED'
            ? 'error'
            : status === 'SKIPPED'
            ? 'default'
            : 'warning';
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}>
            <Tag color={color} style={{ margin: 0, fontWeight: 600 }}>
              {status === 'BOUNCED' ? 'BOUNCED' : status}
            </Tag>
            {record.scheduledAt && record.status === 'APPROVED' && (
              <Tooltip
                title={`Scheduled for automatic dispatch at ${new Date(
                  record.scheduledAt
                ).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} (IST)`}
              >
                <Tag color="geekblue" style={{ fontSize: 10, padding: '0 5px', margin: 0 }}>
                  9:00 AM IST
                </Tag>
              </Tooltip>
            )}
          </div>
        );
      },
    },
    {
      title: 'Actions',
      key: 'actions',
      align: 'right',
      width: 190,
      render: (_, record) => {
        const isApproved = record.status === 'APPROVED';
        const isSent = record.status === 'SENT';
        const isSkipped = record.status === 'SKIPPED';

        return (
          <div className="dashboard-row-actions">
            <Tooltip title="Preview Personalized Email">
              <Button
                size="small"
                type="text"
                icon={<EyeOutlined />}
                className="row-action-icon"
                onClick={() => openPreview(record)}
              />
            </Tooltip>

            {!isApproved && !isSent && (
              <Tooltip
                title={
                  !record.hrEmail || record.contactVerification?.status === 'unverified'
                    ? 'Cannot approve: email missing or unverified. Edit contact first.'
                    : 'Approve for Queue'
                }
              >
                <Button
                  size="small"
                  type="text"
                  icon={<CheckOutlined />}
                  className="row-action-icon primary"
                  disabled={!record.hrEmail || record.contactVerification?.status === 'unverified'}
                  onClick={() => handleApprove(record._id)}
                />
              </Tooltip>
            )}

            {!isSkipped && !isSent && (
              <Tooltip title="Skip Job">
                <Button
                  size="small"
                  type="text"
                  icon={<CloseOutlined />}
                  className="row-action-icon"
                  onClick={() => handleSkip(record._id)}
                />
              </Tooltip>
            )}

            <Tooltip title="Edit Job">
              <Button
                size="small"
                type="text"
                icon={<EditOutlined />}
                className="row-action-icon"
                onClick={() => openEdit(record)}
              />
            </Tooltip>

            <Popconfirm
              title="Delete Job"
              description="Are you sure you want to delete this listing?"
              onConfirm={() => handleDelete(record._id)}
              okText="Yes"
              cancelText="No"
            >
              <Button
                size="small"
                type="text"
                danger
                icon={<DeleteOutlined />}
                className="row-action-icon danger"
              />
            </Popconfirm>
          </div>
        );
      },
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        eyebrow="HUMAN-IN-THE-LOOP STAGING"
        title="Job Review & Batch Approval"
        badge={`${total} Records`}
        subtitle="Inspect imported leads, verify recruiter contacts, preview personalized templates, and approve for the outbound queue."
        actions={
          <Button icon={<ReloadOutlined />} onClick={fetchJobs}>
            Refresh
          </Button>
        }
      />

      <FilterToolbar
        left={
          <>
            <Input
              placeholder="Search company, role, HR email, name..."
              prefix={<SearchOutlined style={{ color: 'var(--text-subtle)' }} />}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onPressEnter={handleSearch}
              style={{ width: 300 }}
              allowClear
            />
            <Select
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val);
                setPage(1);
              }}
              style={{ width: 170 }}
            >
              <Option value="ALL">All Statuses</Option>
              <Option value="REVIEW">Review / New</Option>
              <Option value="APPROVED">Approved</Option>
              <Option value="QUEUED">Queued</Option>
              <Option value="SENT">Sent</Option>
              <Option value="BOUNCED">Bounced</Option>
              <Option value="FAILED">Failed</Option>
              <Option value="SKIPPED">Skipped</Option>
            </Select>
            <Button type="primary" ghost onClick={handleSearch}>
              Search
            </Button>
          </>
        }
        right={
          selectedRowKeys.length > 0 ? (
            <>
              <Text strong style={{ marginRight: 4 }}>
                {selectedRowKeys.length} selected
              </Text>
              <Button type="primary" icon={<CheckOutlined />} onClick={handleBatchApprove}>
                Approve Selected
              </Button>
              <Button icon={<CloseOutlined />} onClick={handleBatchSkip}>
                Skip Selected
              </Button>
              <Popconfirm
                title="Delete Selected"
                description={`Delete ${selectedRowKeys.length} job(s)?`}
                onConfirm={handleBatchDelete}
              >
                <Button danger icon={<DeleteOutlined />}>
                  Delete Selected
                </Button>
              </Popconfirm>
            </>
          ) : null
        }
      />

      <CustomTable
        rowSelection={{
          selectedRowKeys,
          onChange: setSelectedRowKeys,
        }}
        columns={columns}
        dataSource={jobs}
        rowKey="_id"
        loading={loading}
        pagination={{
          current: page,
          pageSize,
          total,
          showSizeChanger: true,
          onChange: (p, ps) => {
            setPage(p);
            setPageSize(ps);
          },
        }}
      />

      {/* Modals */}
      <JobDetailModal
        job={detailJob}
        contact={detailContact}
        visible={detailVisible}
        onClose={() => setDetailVisible(false)}
        onApprove={handleApprove}
        onSkip={handleSkip}
        onEdit={(job) => {
          setDetailVisible(false);
          openEdit(job);
        }}
        onPreviewEmail={(job) => {
          setDetailVisible(false);
          openPreview(job);
        }}
        onSendTest={(job) => {
          setDetailVisible(false);
          if (onSendTestTrigger) onSendTestTrigger(job);
        }}
      />

      <EmailPreviewModal
        visible={previewVisible}
        previewData={previewData}
        onClose={() => setPreviewVisible(false)}
        onSendTest={(preview) => {
          if (onSendTestTrigger) onSendTestTrigger(preview);
        }}
      />

      <EditJobModal
        visible={editVisible}
        job={editingJob}
        onClose={() => setEditVisible(false)}
        onUpdated={() => fetchJobs()}
      />
    </PageContainer>
  );
}

export default JobReview;
