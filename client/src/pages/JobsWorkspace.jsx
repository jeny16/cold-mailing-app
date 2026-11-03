import React from 'react';
import {
  AppstoreOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  ThunderboltOutlined,
  HistoryOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import { Dashboard } from './Dashboard';
import { JobReview } from './JobReview';
import { EmailQueue } from './EmailQueue';
import { JobGPTDiscovery } from './JobGPTDiscovery';
import { SentHistory } from './SentHistory';
import { ImportJobs } from './ImportJobs';

export const JOBS_SUBTABS = [
  { key: 'pipeline', label: 'Opportunities Pipeline', icon: <AppstoreOutlined /> },
  { key: 'review', label: 'Review & Approve', icon: <CheckCircleOutlined />, badgeKey: 'reviewCount' },
  { key: 'queue', label: 'Email Queue', icon: <ClockCircleOutlined />, badgeKey: 'queuedCount' },
  { key: 'jobgpt', label: 'JobGPT Discover', icon: <ThunderboltOutlined /> },
  { key: 'history', label: 'Sent History', icon: <HistoryOutlined /> },
  { key: 'import', label: 'Import Leads', icon: <UploadOutlined /> },
];

export function JobsWorkspace({
  activeSubTab = 'pipeline',
  onChangeSubTab,
  queueStatus,
  onTriggerTestModal,
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      {/* Consolidated Jobs Workspace Sub-Navigation Bar */}
      <div className="workspace-subnav-shell" role="navigation" aria-label="Jobs workspace sub-navigation">
        <div className="workspace-subnav-tabs">
          {JOBS_SUBTABS.map((tab) => {
            const count = tab.badgeKey ? queueStatus?.[tab.badgeKey] || 0 : 0;
            const isActive = activeSubTab === tab.key;
            return (
              <button
                key={tab.key}
                className={`workspace-subnav-btn ${isActive ? 'active' : ''}`}
                onClick={() => onChangeSubTab(tab.key)}
                aria-current={isActive ? 'page' : undefined}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {count > 0 && <span className="workspace-subnav-count">{count}</span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Jobs Sub-View */}
      {activeSubTab === 'pipeline' && (
        <Dashboard
          onNavigate={(targetTab) => onChangeSubTab(targetTab)}
          onTriggerTestModal={onTriggerTestModal}
        />
      )}

      {activeSubTab === 'review' && (
        <JobReview onSendTestTrigger={onTriggerTestTrigger(onTriggerTestModal)} />
      )}

      {activeSubTab === 'queue' && <EmailQueue />}

      {activeSubTab === 'jobgpt' && (
        <JobGPTDiscovery onNavigateToReview={() => onChangeSubTab('review')} />
      )}

      {activeSubTab === 'history' && <SentHistory />}

      {activeSubTab === 'import' && (
        <ImportJobs onNavigateToReview={() => onChangeSubTab('review')} />
      )}
    </div>
  );
}

function onTriggerTestTrigger(fn) {
  return fn;
}

export default JobsWorkspace;

