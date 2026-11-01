import React from 'react';
import { Badge, Button, Tooltip } from 'antd';
import {
  AppstoreOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  HistoryOutlined,
  InboxOutlined,
  MailOutlined,
  PauseCircleOutlined,
  PlayCircleOutlined,
  SettingOutlined,
  UploadOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
} from '@ant-design/icons';

const navigation = [
  { key: 'dashboard', label: 'Overview', icon: <AppstoreOutlined /> },
  { key: 'review', label: 'Review jobs', icon: <CheckCircleOutlined />, badge: 'reviewCount' },
  { key: 'queue', label: 'Email queue', icon: <ClockCircleOutlined />, badge: 'queuedCount' },
  { key: 'history', label: 'Sent history', icon: <HistoryOutlined /> },
  { key: 'import', label: 'Import jobs', icon: <UploadOutlined /> },
  { key: 'settings', label: 'Settings', icon: <SettingOutlined /> },
];

export function Navbar({ activeTab, onSelectTab, queueStatus, onToggleQueue, queueLoading, sidebarCollapsed, onToggleSidebar }) {
  const isRunning = queueStatus?.state === 'RUNNING';
  const pageTitle = navigation.find(({ key }) => key === activeTab)?.label || 'Overview';

  return (
    <>
      <aside className="app-sidebar">
        <Tooltip title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} placement="right">
          <button className="sidebar-toggle" onClick={onToggleSidebar} aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
            {sidebarCollapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
          </button>
        </Tooltip>
        <button className="brand-lockup" onClick={() => onSelectTab('dashboard')}>
          <span className="brand-mark"><MailOutlined /></span>
          <span className="brand-copy">
            <strong>Outreach Desk</strong>
            <small>APPLICATION CRM</small>
          </span>
        </button>

        <div className="sidebar-section-label">WORKSPACE</div>
        <nav className="sidebar-nav" aria-label="Main navigation">
          {navigation.map((item) => {
            const count = queueStatus?.[item.badge] || 0;
            return (
              <button
                key={item.key}
                className={`sidebar-link ${activeTab === item.key ? 'active' : ''}`}
                onClick={() => onSelectTab(item.key)}
                aria-current={activeTab === item.key ? 'page' : undefined}
              >
                <span className="sidebar-link-icon">{item.icon}</span>
                <span className="sidebar-link-label">{item.label}</span>
                {count > 0 && <Badge count={count} overflowCount={99} className="sidebar-badge" />}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-queue-state">
            <span className={`queue-state-dot ${isRunning ? 'running' : ''}`} />
            <span><strong>{isRunning ? 'Queue is running' : 'Queue is paused'}</strong><small>{queueStatus?.queuedCount || 0} emails waiting</small></span>
          </div>
          <Tooltip title={isRunning ? 'Pause email queue' : 'Start email queue'}>
            <Button
              block
              type="primary"
              icon={isRunning ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
              onClick={onToggleQueue}
              loading={queueLoading}
              className="sidebar-queue-button"
            >
              {isRunning ? 'Pause sending' : 'Start sending'}
            </Button>
          </Tooltip>
          <div className="sidebar-safe-note"><InboxOutlined /> Your outreach, organized</div>
        </div>
      </aside>

      <header className="workspace-header">
        <div className="mobile-brand"><span className="brand-mark"><MailOutlined /></span><strong>Outreach Desk</strong></div>
        <div className="workspace-heading"><span className="eyebrow">WORKSPACE</span><strong>{pageTitle}</strong></div>
        <div className="workspace-header-right">
          <span className={`header-status ${isRunning ? 'online' : ''}`}><i />{isRunning ? 'Sending active' : 'Queue paused'}</span>
          <span className={`environment-chip ${queueStatus?.dryRun ? 'dry' : 'live'}`}>{queueStatus?.dryRun ? 'SAFE MODE' : 'LIVE SENDING'}</span>
        </div>
      </header>
    </>
  );
}

export default Navbar;
