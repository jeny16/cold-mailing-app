import React, { useState, useEffect } from 'react';
import {
  Card,
  Input,
  Button,
  Table,
  Tag,
  Space,
  Alert,
  Tooltip,
  Badge,
  Spin,
  notification,
  Select,
  Row,
  Col,
  Statistic,
  Modal,
} from 'antd';
import {
  SearchOutlined,
  ThunderboltOutlined,
  CloudServerOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ExclamationCircleOutlined,
  LinkOutlined,
  UserOutlined,
  SafetyCertificateOutlined,
  RocketOutlined,
  ReloadOutlined,
  FileTextOutlined,
} from '@ant-design/icons';
import { JobGPTAPI } from '../services/api';
import {
  PageContainer,
  PageHeader,
  KpiGrid,
  KpiCard,
  FilterToolbar,
  SectionCard,
} from '../components/ui/PageLayout';
import { CustomTable } from '../components/CustomTable';

const { Option } = Select;

export function JobGPTDiscovery({ onNavigateToReview }) {
  const [statusLoading, setStatusLoading] = useState(false);
  const [statusData, setStatusData] = useState(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [importLoading, setImportLoading] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [selectedRows, setSelectedRows] = useState([]);
  const [credits, setCredits] = useState(null);

  // Search parameters
  const [query, setQuery] = useState('Full Stack Developer');
  const [location, setLocation] = useState('Ahmedabad, India');
  const [limit, setLimit] = useState(20);

  // Resume / Recruiter modal
  const [activeModalJob, setActiveModalJob] = useState(null);
  const [modalType, setModalType] = useState(null); // 'recruiters' | 'resume'
  const [modalLoading, setModalLoading] = useState(false);
  const [modalContent, setModalContent] = useState(null);

  const fetchStatus = async () => {
    try {
      setStatusLoading(true);
      const res = await JobGPTAPI.getStatus();
      if (res.success) {
        setStatusData(res.data);
      }
      // Also attempt credits
      try {
        const credRes = await JobGPTAPI.getCredits();
        if (credRes.success && credRes.data) {
          setCredits(credRes.data);
        }
      } catch (_) {}
    } catch (err) {
      console.error('Failed to fetch JobGPT status:', err);
    } finally {
      setStatusLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const handleSearch = async () => {
    try {
      setSearchLoading(true);
      setSelectedRowKeys([]);
      setSelectedRows([]);
      const res = await JobGPTAPI.searchJobs({ query, location, limit });
      if (res.success && res.data) {
        setSearchResults(res.data.jobs || []);
        notification.success({
          message: 'Job Discovery Complete',
          description: `Found ${res.data.totalFound || 0} vacancies through JobGPT MCP.`,
        });
      }
    } catch (err) {
      notification.error({
        message: 'Search Failed',
        description: err.response?.data?.error || err.message,
      });
    } finally {
      setSearchLoading(false);
    }
  };

  const handleMatchJobs = async () => {
    try {
      setSearchLoading(true);
      setSelectedRowKeys([]);
      setSelectedRows([]);
      const res = await JobGPTAPI.matchJobs({ limit });
      if (res.success && res.data) {
        setSearchResults(res.data.jobs || []);
        notification.success({
          message: 'Saved Matches Retrieved',
          description: `Retrieved ${res.data.totalFound || 0} saved profile matches.`,
        });
      }
    } catch (err) {
      notification.error({
        message: 'Match Retrieval Failed',
        description: err.response?.data?.error || err.message,
      });
    } finally {
      setSearchLoading(false);
    }
  };

  const handleImportSelected = async () => {
    if (!selectedRows.length) return;
    try {
      setImportLoading(true);
      const res = await JobGPTAPI.importJobs(selectedRows);
      if (res.success && res.data) {
        notification.success({
          message: 'Jobs Imported Successfully',
          description: `Imported ${res.data.importedCount} new vacancies. ${res.data.duplicateCount} duplicates skipped.`,
        });
        // Refresh status counters
        fetchStatus();
        // Remove imported jobs or mark them
        setSelectedRowKeys([]);
        setSelectedRows([]);
        if (onNavigateToReview) {
          setTimeout(() => onNavigateToReview(), 1200);
        }
      }
    } catch (err) {
      notification.error({
        message: 'Import Failed',
        description: err.response?.data?.error || err.message,
      });
    } finally {
      setImportLoading(false);
    }
  };

  const columns = [
    {
      title: 'Company & Role',
      key: 'role',
      render: (_, r) => (
        <div>
          <div style={{ fontWeight: 600, fontSize: 14, color: '#182b2a' }}>{r.role}</div>
          <div style={{ color: '#0f766e', fontWeight: 500, display: 'flex', alignItems: 'center', gap: 6 }}>
            <span>{r.company}</span>
            {r.sourceUrl && (
              <a href={r.sourceUrl} target="_blank" rel="noreferrer" style={{ color: '#0f766e' }}>
                <LinkOutlined />
              </a>
            )}
          </div>
          {r.techStack && (
            <div style={{ fontSize: 12, color: '#6d7c77', marginTop: 4 }}>
              Stack: {r.techStack}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Location / Mode',
      key: 'location',
      width: 170,
      render: (_, r) => (
        <div>
          <div style={{ fontSize: 13, color: '#2d3748' }}>{r.location || 'India'}</div>
          <Tag color={r.remote ? 'purple' : 'default'} style={{ marginTop: 4 }}>
            {r.remote ? 'Remote' : r.job?.workMode || 'Office'}
          </Tag>
        </div>
      ),
    },
    {
      title: 'Fit Score',
      key: 'fitScore',
      width: 130,
      sorter: (a, b) => (b.jobFitScore || 0) - (a.jobFitScore || 0),
      render: (_, r) => {
        const score = r.jobFitScore || 0;
        const color = score >= 75 ? '#16846b' : score >= 50 ? '#d49a3a' : '#9ca3af';
        return (
          <div>
            <span style={{ fontWeight: 700, fontSize: 16, color }}>{score}%</span>
            <div style={{ fontSize: 11, color: '#6d7c77' }}>
              {score >= 75 ? 'Strong Match' : score >= 50 ? 'Moderate' : 'Low Match'}
            </div>
          </div>
        );
      },
    },
    {
      title: 'Status / Contact',
      key: 'status',
      width: 180,
      render: (_, r) => (
        <div>
          {r.alreadyImported ? (
            <Tag color="cyan">Already Imported</Tag>
          ) : r.isDuplicate ? (
            <Tag color="orange" title={r.duplicateReason}>
              Duplicate
            </Tag>
          ) : (
            <Tag color="green">Ready to Import</Tag>
          )}

          {r.hrEmail ? (
            <div style={{ fontSize: 11, color: '#0f766e', marginTop: 4 }}>
              ✉ {r.hrEmail}
            </div>
          ) : (
            <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 4 }}>
              No direct HR email
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 120,
      render: (_, r) => (
        <Button
          size="small"
          type="primary"
          disabled={r.alreadyImported}
          loading={importLoading}
          onClick={() => {
            setSelectedRows([r]);
            handleImportSelected();
          }}
        >
          Import
        </Button>
      ),
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        eyebrow="AI VACANCY DISCOVERY"
        title="JobGPT MCP Discovery"
        subtitle="Official 6figr JobGPT MCP client for live vacancy search, recruiter discovery, and candidate matching."
        actions={
          <Button icon={<ReloadOutlined />} onClick={fetchStatus} loading={statusLoading}>
            Refresh Status
          </Button>
        }
      />

      <KpiGrid columns={4}>
        <KpiCard
          label="MCP Connection"
          value={statusData?.connected ? 'Connected' : 'Offline'}
          icon={statusData?.connected ? <CheckCircleOutlined /> : <CloseCircleOutlined />}
          tone={statusData?.connected ? 'success' : 'danger'}
          meta={statusData?.configured ? 'API Key Configured' : 'Missing JOBGPT_API_KEY'}
        />
        <KpiCard
          label="Available Tools"
          value={statusData?.toolsCount || 0}
          icon={<CloudServerOutlined />}
          tone="brand"
          meta="search_jobs, match_jobs, recruiters"
        />
        <KpiCard
          label="JobGPT Imported"
          value={statusData?.stats?.importedCount || 0}
          icon={<RocketOutlined />}
          tone="info"
          meta={`${statusData?.stats?.highFitCount || 0} high-fit matches in CRM`}
        />
        <KpiCard
          label="Approval Queue"
          value={statusData?.stats?.pendingApprovalCount || 0}
          icon={<SafetyCertificateOutlined />}
          tone="warning"
          meta="Human approval required for SMTP"
        />
      </KpiGrid>

      {!statusData?.configured && (
        <Alert
          type="warning"
          showIcon
          message="JobGPT API Key Required"
          description={
            <span>
              To search live vacancies, generate an API key from your{' '}
              <a href="https://6figr.com/account" target="_blank" rel="noreferrer">
                6figr Account
              </a>{' '}
              and add it to <code>.env</code> as <code>JOBGPT_API_KEY=your_key</code>.
            </span>
          }
        />
      )}

      <FilterToolbar
        left={
          <>
            <Input
              prefix={<SearchOutlined style={{ color: 'var(--text-subtle)' }} />}
              placeholder="Role / tech keywords (e.g. MERN Developer, React)"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onPressEnter={handleSearch}
              style={{ width: 320 }}
            />
            <Select style={{ width: 200 }} value={location} onChange={setLocation}>
              <Option value="Ahmedabad, India">Ahmedabad, Gujarat</Option>
              <Option value="Remote, India">Remote (India)</Option>
              <Option value="India">All India</Option>
              <Option value="Bangalore, India">Bangalore</Option>
              <Option value="Pune, India">Pune</Option>
            </Select>
            <Select style={{ width: 130 }} value={limit} onChange={setLimit}>
              <Option value={10}>10 jobs</Option>
              <Option value={20}>20 jobs</Option>
              <Option value={30}>30 jobs</Option>
            </Select>
          </>
        }
        right={
          <>
            <Button
              icon={<ThunderboltOutlined />}
              onClick={handleMatchJobs}
              loading={searchLoading}
            >
              Saved Matches
            </Button>
            <Button
              type="primary"
              icon={<SearchOutlined />}
              onClick={handleSearch}
              loading={searchLoading}
            >
              Search Jobs
            </Button>
          </>
        }
      />

      <SectionCard
        title="Discovered Vacancies"
        badge={searchResults.length}
        noPadding
        actions={
          selectedRows.length > 0 ? (
            <Button
              type="primary"
              loading={importLoading}
              onClick={handleImportSelected}
            >
              Import {selectedRows.length} Selected Jobs to Review
            </Button>
          ) : null
        }
      >
        <CustomTable
          rowKey={(r) => r.externalJobId || r.normalizedJobKey || r.company + r.role}
          dataSource={searchResults}
          columns={columns}
          loading={searchLoading}
          rowSelection={{
            selectedRowKeys,
            onChange: (keys, rows) => {
              setSelectedRowKeys(keys);
              setSelectedRows(rows);
            },
            getCheckboxProps: (r) => ({
              disabled: r.alreadyImported,
            }),
          }}
          pagination={{ pageSize: 10 }}
        />
      </SectionCard>

      <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
        <SafetyCertificateOutlined style={{ color: 'var(--brand-text)', marginRight: 6 }} />
        Strict Approval Safeguards Active · All JobGPT imports enter CRM in DRAFT status · Human review required before dispatch.
      </div>
    </PageContainer>
  );
}

export default JobGPTDiscovery;
