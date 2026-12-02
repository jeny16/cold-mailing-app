import React, { useState, useEffect, useRef } from 'react';
import { Badge, Button, Drawer, Dropdown, Tooltip } from 'antd';
import {
  AppstoreOutlined,
  LaptopOutlined,
  ProjectOutlined,
  ReadOutlined,
  CalendarOutlined,
  FilePdfOutlined,
  DollarOutlined,
  SettingOutlined,
  PauseCircleOutlined,
  PlayCircleOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  SunOutlined,
  MoonOutlined,
  SendOutlined,
  SearchOutlined,
  DownOutlined,
  BellOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  ThunderboltOutlined,
  HistoryOutlined,
  UploadOutlined,
  BarChartOutlined,
  LogoutOutlined,
  BellFilled,
} from '@ant-design/icons';

import { useNotificationSettings, showBrowserNotification } from '../services/notifications';

export const WORKSPACE_GROUPS = [
  {
    label: 'Menu',
    items: [
      { key: 'home', label: 'Dashboard', icon: <AppstoreOutlined /> },
      {
        key: 'jobs',
        label: 'Jobs CRM',
        icon: <LaptopOutlined />,
        badgeKey: 'jobsBadge',
        children: [
          { key: 'pipeline', label: 'Opportunities Pipeline' },
          { key: 'review', label: 'Review & Approve', badgeKey: 'reviewCount' },
          { key: 'queue', label: 'Email Queue', badgeKey: 'queuedCount' },
          { key: 'jobgpt', label: 'JobGPT Discover' },
          { key: 'history', label: 'Sent History' },
          { key: 'import', label: 'Import Leads' },
        ],
      },
      { key: 'freelance', label: 'Freelance', icon: <ProjectOutlined /> },
      { key: 'learning', label: 'Learning', icon: <ReadOutlined /> },
    ],
  },
  {
    label: 'Others',
    items: [
      { key: 'planner', label: 'Calendar & Planner', icon: <CalendarOutlined />, badgeKey: 'followupsBadge' },
      { key: 'documents', label: 'PDF & Documents', icon: <FilePdfOutlined /> },
      { key: 'finance', label: 'Finance & Income', icon: <DollarOutlined /> },
      { key: 'poc-sensor', label: 'POC Sensor', icon: <ThunderboltOutlined /> },
      { key: 'settings', label: 'Settings', icon: <SettingOutlined /> },
    ],
  },
];

const QUICK_COMMANDS = [
  { key: 'home', label: 'Go to Dashboard Overview', icon: <AppstoreOutlined />, ws: 'home' },
  { key: 'jobs-pipeline', label: 'Jobs: Opportunities Pipeline', icon: <LaptopOutlined />, ws: 'jobs', sub: 'pipeline' },
  { key: 'jobs-review', label: 'Jobs: Review & Approve Staging', icon: <CheckCircleOutlined />, ws: 'jobs', sub: 'review' },
  { key: 'jobs-queue', label: 'Jobs: Email Dispatch Queue', icon: <ClockCircleOutlined />, ws: 'jobs', sub: 'queue' },
  { key: 'jobs-jobgpt', label: 'Jobs: JobGPT MCP Discovery', icon: <ThunderboltOutlined />, ws: 'jobs', sub: 'jobgpt' },
  { key: 'jobs-history', label: 'Jobs: Sent Email History', icon: <HistoryOutlined />, ws: 'jobs', sub: 'history' },
  { key: 'jobs-import', label: 'Jobs: Import JSON Leads', icon: <UploadOutlined />, ws: 'jobs', sub: 'import' },
  { key: 'planner', label: 'Open Follow-up Calendar & Planner', icon: <CalendarOutlined />, ws: 'planner' },
  { key: 'documents', label: 'Open PDF Studio & Redactor', icon: <FilePdfOutlined />, ws: 'documents' },
  { key: 'freelance', label: 'Open Freelance Projects', icon: <ProjectOutlined />, ws: 'freelance' },
  { key: 'learning', label: 'Open Learning & Skills', icon: <ReadOutlined />, ws: 'learning' },
  { key: 'finance', label: 'Open Finance & Invoices', icon: <DollarOutlined />, ws: 'finance' },
  { key: 'poc-sensor', label: 'Open POC Sensor Monitor', icon: <ThunderboltOutlined />, ws: 'poc-sensor' },
  { key: 'settings', label: 'Open Workspace Settings', icon: <SettingOutlined />, ws: 'settings' },
];

export function Navbar({
  activeWorkspace,
  activeJobsSubTab = 'pipeline',
  onSelectWorkspace,
  queueStatus,
  onToggleQueue,
  queueLoading,
  sidebarCollapsed,
  mobileDrawerOpen,
  onCloseMobileDrawer,
}) {
  const [jobsExpanded, setJobsExpanded] = useState(true);

  const isRunning = queueStatus?.state === 'RUNNING';
  const reviewCount = queueStatus?.reviewCount || 0;
  const queuedCount = queueStatus?.queuedCount || 0;
  const followupsDue = queueStatus?.followupsDue || 0;

  const badgeCounts = {
    jobsBadge: reviewCount + queuedCount,
    reviewCount,
    queuedCount,
    followupsBadge: followupsDue,
  };

  const handleNavClick = (wsKey, subTabKey = 'pipeline') => {
    onSelectWorkspace(wsKey, subTabKey);
    if (onCloseMobileDrawer) onCloseMobileDrawer();
  };

  const renderNavigationContent = (isCollapsedView = false) => (
    <>
      <div className="sidebar-groups">
        {WORKSPACE_GROUPS.map((group) => (
          <div className="sidebar-group" key={group.label}>
            <div className="sidebar-section-label">{group.label}</div>
            <nav className="sidebar-nav" aria-label={group.label}>
              {group.items.map((item) => {
                const count = item.badgeKey ? badgeCounts[item.badgeKey] || 0 : 0;
                const isActive = activeWorkspace === item.key;
                const hasChildren = Array.isArray(item.children) && item.children.length > 0;

                const buttonEl = (
                  <button
                    key={item.key}
                    className={`sidebar-link ${isActive ? 'active' : ''}`}
                    onClick={() => {
                      if (hasChildren && !isCollapsedView) {
                        if (activeWorkspace === 'jobs') {
                          setJobsExpanded((prev) => !prev);
                        } else {
                          setJobsExpanded(true);
                          handleNavClick(item.key, activeJobsSubTab || 'pipeline');
                        }
                      } else {
                        handleNavClick(item.key, activeJobsSubTab || 'pipeline');
                      }
                    }}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <span className="sidebar-link-icon">{item.icon}</span>
                    <span className="sidebar-link-label">{item.label}</span>
                    {count > 0 && !hasChildren && (
                      <Badge count={count} overflowCount={99} className="sidebar-badge" />
                    )}
                    {hasChildren && (
                      <DownOutlined
                        className={`sidebar-chevron ${jobsExpanded ? 'open' : ''}`}
                      />
                    )}
                  </button>
                );

                return (
                  <div key={item.key}>
                    {isCollapsedView ? (
                      <Tooltip
                        title={count > 0 ? `${item.label} (${count})` : item.label}
                        placement="right"
                      >
                        {buttonEl}
                      </Tooltip>
                    ) : (
                      buttonEl
                    )}

                    {/* TailAdmin Accordion Submenu */}
                    {hasChildren && !isCollapsedView && jobsExpanded && (
                      <div className="sidebar-subnav">
                        {item.children.map((sub) => {
                          const subCount = sub.badgeKey ? badgeCounts[sub.badgeKey] || 0 : 0;
                          const isSubActive =
                            activeWorkspace === 'jobs' && activeJobsSubTab === sub.key;
                          return (
                            <button
                              key={sub.key}
                              className={`sidebar-sublink ${isSubActive ? 'active' : ''}`}
                              onClick={() => handleNavClick('jobs', sub.key)}
                            >
                              <span>{sub.label}</span>
                              {subCount > 0 && (
                                <span className="sidebar-pill-badge">{subCount}</span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </nav>
          </div>
        ))}
      </div>

      {/* TailAdmin Bottom Sidebar Widget Card */}
      <div className="sidebar-bottom">
        <div className="tailadmin-sidebar-box">
          <div className="tailadmin-sidebar-box-top">
            <div className="tailadmin-sidebar-box-title">
              <span className={`queue-state-dot ${isRunning ? 'running' : ''}`} />
              <span>{isRunning ? 'Queue Active' : 'Queue Paused'}</span>
            </div>
          </div>

          <div className="tailadmin-sidebar-box-desc">
            {queuedCount} email(s) queued · {queueStatus?.sentToday || 0}/{queueStatus?.dailyLimit || 50} sent today
          </div>

          <Tooltip
            title={isRunning ? 'Pause email dispatch queue' : 'Start email dispatch queue'}
            placement={isCollapsedView ? 'right' : 'top'}
          >
            <Button
              block
              type="primary"
              danger={isRunning}
              icon={isRunning ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
              onClick={onToggleQueue}
              loading={queueLoading}
              className="sidebar-queue-button"
            >
              <span>{isRunning ? 'Pause Queue' : 'Start Queue'}</span>
            </Button>
          </Tooltip>
        </div>
      </div>
    </>
  );

  return (
    <>
      {/* Desktop & Tablet Fixed Sidebar */}
      <aside className="app-sidebar" aria-label="Primary Workspace Navigation">
        <div className="sidebar-top-row">
          <button
            className="brand-lockup"
            onClick={() => handleNavClick('home')}
            title="JenyOS Dashboard"
          >
            <span className="brand-mark">
              <BarChartOutlined />
            </span>
            <span className="brand-copy">
              <strong>JenyOS</strong>
            </span>
          </button>
        </div>

        {renderNavigationContent(sidebarCollapsed)}
      </aside>

      {/* Mobile Navigation Drawer */}
      <Drawer
        placement="left"
        width={280}
        open={mobileDrawerOpen}
        onClose={onCloseMobileDrawer}
        closable={false}
        styles={{
          body: {
            background: 'var(--sidebar-bg)',
            padding: '0 var(--space-5) var(--space-5)',
            display: 'flex',
            flexDirection: 'column',
            color: 'var(--sidebar-text)',
          },
        }}
      >
        <div className="sidebar-top-row">
          <button className="brand-lockup" onClick={() => handleNavClick('home')}>
            <span className="brand-mark">
              <BarChartOutlined />
            </span>
            <span className="brand-copy">
              <strong>JenyOS</strong>
            </span>
          </button>
        </div>
        {renderNavigationContent(false)}
      </Drawer>
    </>
  );
}

export function WorkspaceHeader({
  queueStatus,
  themeMode,
  onToggleTheme,
  onOpenTestModal,
  sidebarCollapsed,
  onToggleSidebar,
  onOpenMobileDrawer,
  onNavigateWorkspace,
  onLogout,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const searchInputRef = useRef(null);

  const isRunning = queueStatus?.state === 'RUNNING';
  const notif = useNotificationSettings();

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleHeaderToggle = () => {
    if (window.innerWidth <= 768) {
      onOpenMobileDrawer();
    } else {
      onToggleSidebar();
    }
  };

  const filteredCommands = QUICK_COMMANDS.filter((cmd) =>
    cmd.label.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  const userMenuItems = [
    {
      key: 'test-email',
      icon: <SendOutlined />,
      label: 'Send Safe Test Email',
    },
    {
      key: 'review',
      icon: <CheckCircleOutlined />,
      label: `Review Pending Jobs (${queueStatus?.reviewCount || 0})`,
    },
    {
      key: 'queue',
      icon: <ClockCircleOutlined />,
      label: `Email Dispatch Queue (${queueStatus?.queuedCount || 0})`,
    },
    { type: 'divider' },
    {
      key: 'settings',
      icon: <SettingOutlined />,
      label: 'Workspace Settings',
    },
    { key: 'logout', icon: <LogoutOutlined />, label: 'Sign out', danger: true },
  ];

  return (
    <header className="workspace-header">
      {/* Left: Square Bordered Sidebar Toggle + Command Search Bar */}
      <div className="workspace-header-left">
        <button
          className="header-sidebar-toggle"
          onClick={handleHeaderToggle}
          aria-label="Toggle sidebar navigation"
          title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {sidebarCollapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
        </button>

        <div className="tailadmin-search-wrapper">
          <div className="tailadmin-search-box">
            <span className="tailadmin-search-icon">
              <SearchOutlined />
            </span>
            <input
              ref={searchInputRef}
              type="text"
              className="tailadmin-search-input"
              placeholder="Search or type command..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && filteredCommands.length > 0) {
                  const first = filteredCommands[0];
                  onNavigateWorkspace(first.ws, first.sub || 'pipeline');
                  setSearchQuery('');
                  searchInputRef.current?.blur();
                }
              }}
            />
            <span className="tailadmin-kbd">⌘K</span>
          </div>

          {searchFocused && (
            <div
              style={{
                position: 'absolute',
                top: 'calc(100% + 6px)',
                left: 0,
                right: 0,
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-md)',
                boxShadow: 'var(--shadow-md)',
                padding: 6,
                zIndex: 1050,
                maxHeight: 280,
                overflowY: 'auto',
              }}
            >
              {filteredCommands.map((cmd) => (
                <button
                  key={cmd.key}
                  type="button"
                  onMouseDown={() => {
                    onNavigateWorkspace(cmd.ws, cmd.sub || 'pipeline');
                    setSearchQuery('');
                    setSearchFocused(false);
                  }}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '8px 12px',
                    border: 0,
                    borderRadius: 8,
                    background: 'transparent',
                    color: 'var(--text-secondary)',
                    fontSize: 13,
                    fontWeight: 500,
                    cursor: 'pointer',
                    textAlign: 'left',
                    fontFamily: 'inherit',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'var(--surface-muted)';
                    e.currentTarget.style.color = 'var(--brand-text)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'transparent';
                    e.currentTarget.style.color = 'var(--text-secondary)';
                  }}
                >
                  <span style={{ color: 'var(--brand-text)' }}>{cmd.icon}</span>
                  <span>{cmd.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right: Status Pills + Circular Theme Toggle + Notification Bell + User Profile */}
      <div className="workspace-header-right">
        <span className={`environment-chip ${queueStatus?.dryRun ? 'dry' : 'live'}`}>
          {queueStatus?.dryRun ? 'Dry Run' : 'Live SMTP'}
        </span>

        <div className={`header-status-pill ${isRunning ? 'online' : ''}`}>
          <i />
          <span>
            {isRunning ? 'Sending' : 'Paused'} · {queueStatus?.sentToday || 0}/
            {queueStatus?.dailyLimit || 50}
          </span>
        </div>

        <Tooltip
          title={themeMode === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        >
          <button
            className="header-circle-btn"
            onClick={onToggleTheme}
            aria-label="Toggle color theme"
          >
            {themeMode === 'dark' ? <SunOutlined /> : <MoonOutlined />}
          </button>
        </Tooltip>

        <Dropdown
          trigger={['click']}
          menu={{
            items: [
              notif.permission === 'unsupported'
                ? { key: 'na', label: 'Not supported in this browser', disabled: true }
                : notif.permission === 'denied'
                ? {
                    key: 'blocked',
                    label: 'Blocked – allow notifications in browser site settings',
                    disabled: true,
                  }
                : notif.active
                ? { key: 'off', label: 'Turn off browser notifications' }
                : { key: 'on', label: 'Enable browser notifications' },
              {
                key: 'test',
                label: 'Send test notification',
                disabled: !notif.active,
              },
              { type: 'divider' },
              { key: 'queue', label: 'Open dispatch queue' },
            ],
            onClick: async ({ key }) => {
              if (key === 'on') {
                const r = await notif.enable();
                if (r === 'granted') {
                  showBrowserNotification('Notifications enabled', {
                    body: "You'll be alerted about replies, bounces and queue activity.",
                    tag: 'jenyos-test',
                  });
                }
              }
              if (key === 'off') notif.disable();
              if (key === 'test') {
                showBrowserNotification('JenyOS test notification', {
                  body: 'Browser notifications are working.',
                  tag: 'jenyos-test',
                  onClick: () => onNavigateWorkspace('jobs', 'queue'),
                });
              }
              if (key === 'queue') onNavigateWorkspace('jobs', 'queue');
            },
          }}
        >
          <button className="header-circle-btn" aria-label="Notifications">
            {notif.active ? <BellFilled /> : <BellOutlined />}
            <span className={`header-notify-dot ${notif.active ? 'online' : ''}`} />
          </button>
        </Dropdown>

        <Dropdown
          trigger={['click']}
          menu={{
            items: userMenuItems,
            onClick: ({ key }) => {
              if (key === 'test-email' && onOpenTestModal) onOpenTestModal();
              if (key === 'review') onNavigateWorkspace('jobs', 'review');
              if (key === 'queue') onNavigateWorkspace('jobs', 'queue');
              if (key === 'settings') onNavigateWorkspace('settings');
              if (key === 'logout' && onLogout) onLogout();
            },
          }}
        >
          <button className="tailadmin-user-btn" type="button">
            <span className="tailadmin-user-avatar">JP</span>
            <span className="tailadmin-user-name">Jeny</span>
            <DownOutlined style={{ fontSize: 11, color: 'var(--text-muted)' }} />
          </button>
        </Dropdown>
      </div>
    </header>
  );
}

export default Navbar;
