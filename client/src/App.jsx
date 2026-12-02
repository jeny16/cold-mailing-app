import React, { useState, useEffect } from 'react';
import { ConfigProvider, Layout, App as AntdApp, theme as antdTheme } from 'antd';
import { Navbar, WorkspaceHeader } from './components/Navbar';
import { HomeDashboard } from './pages/HomeDashboard';
import { JobsWorkspace } from './pages/JobsWorkspace';
import { PlannerWorkspace } from './pages/PlannerWorkspace';
import { PocSensor } from './pages/PocSensor';
import { FinanceHub } from './pages/FinanceHub';
import { PdfEditor } from './pages/PdfEditor';
import { Settings } from './pages/Settings';
import { TestEmailModal } from './components/TestEmailModal';
import { useQueueNotifications } from './services/notifications';
import { Login } from './pages/Login';
import { LearningHub } from './pages/LearningHub';
import { FreelanceProjects } from './pages/FreelanceProjects';
import {
  QueueAPI,
  StatsAPI,
  AuthAPI,
  getToken,
  clearToken,
  AUTH_EXPIRED_EVENT,
} from './services/api';

const { Content } = Layout;

const VALID_WORKSPACES = [
  'home',
  'jobs',
  'freelance',
  'learning',
  'planner',
  'documents',
  'finance',
  'settings',
  'poc-sensor',
];

const VALID_JOBS_SUBTABS = ['pipeline', 'review', 'queue', 'jobgpt', 'history', 'import'];

function parseRoute(pathname) {
  const parts = pathname
    .replace(/^\/+|\/+$/g, '')
    .split('/')
    .filter(Boolean);
  const first = parts[0] || 'home';
  const second = parts[1];

  // Backward compatibility for legacy URLs
  if (first === 'dashboard') return { workspace: 'jobs', jobsSubTab: 'pipeline' };
  if (['review', 'queue', 'jobgpt', 'history', 'import'].includes(first)) {
    return { workspace: 'jobs', jobsSubTab: first };
  }
  if (first === 'pdf-edit') return { workspace: 'documents', jobsSubTab: 'pipeline' };

  const workspace = VALID_WORKSPACES.includes(first) ? first : 'home';
  const jobsSubTab =
    workspace === 'jobs' && VALID_JOBS_SUBTABS.includes(second) ? second : 'pipeline';

  return { workspace, jobsSubTab };
}

function MainApp({ themeMode, onToggleTheme, onLogout }) {
  const initialRoute = parseRoute(window.location.pathname);
  const [activeWorkspace, setActiveWorkspace] = useState(initialRoute.workspace);
  const [activeJobsSubTab, setActiveJobsSubTab] = useState(initialRoute.jobsSubTab);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => localStorage.getItem('outreach-sidebar-collapsed') === 'true'
  );
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [queueStatus, setQueueStatus] = useState(null);
  const [queueLoading, setQueueLoading] = useState(false);

  // Global test email modal
  const [testModalVisible, setTestModalVisible] = useState(false);
  const [testInitialJob, setTestInitialJob] = useState(null);

  useEffect(() => {
    const handlePopState = () => {
      const parsed = parseRoute(window.location.pathname);
      setActiveWorkspace(parsed.workspace);
      setActiveJobsSubTab(parsed.jobsSubTab);
    };
    window.addEventListener('popstate', handlePopState);
    if (window.location.pathname === '/') {
      window.history.replaceState({ workspace: 'home' }, '', '/home');
    }
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateWorkspace = (workspace, jobsSubTab = 'pipeline') => {
    setActiveWorkspace(workspace);
    if (workspace === 'jobs') {
      setActiveJobsSubTab(jobsSubTab);
    }
    const path =
      workspace === 'jobs' && jobsSubTab !== 'pipeline'
        ? `/jobs/${jobsSubTab}`
        : `/${workspace}`;
    if (window.location.pathname !== path) {
      window.history.pushState({ workspace, jobsSubTab }, '', path);
    }
  };

  useQueueNotifications(queueStatus, navigateWorkspace);

  const handleChangeJobsSubTab = (subTab) => {
    navigateWorkspace('jobs', subTab);
  };

  const toggleSidebar = () => {
    setSidebarCollapsed((collapsed) => {
      const next = !collapsed;
      localStorage.setItem('outreach-sidebar-collapsed', String(next));
      return next;
    });
  };

  const fetchGlobalState = async () => {
    try {
      const [queueRes, statsRes] = await Promise.all([
        QueueAPI.getStatus(),
        StatsAPI.getStats(),
      ]);
      const s = statsRes.stats || {};
      const queuedCount =
        s.queued ?? (Array.isArray(queueRes.queuedJobs) ? queueRes.queuedJobs.length : 0);

      setQueueStatus({
        ...queueRes,
        queuedCount,
        reviewCount: s.review || 0,
        followupsDue: s.followupsScheduled || s.followupsDue || 0,
        replies: s.replies ?? 0,
        bounced: s.bounced ?? 0,
        sentToday: s.sentToday ?? queueRes.sentToday ?? 0,
        dailyLimit: s.dailyLimit ?? queueRes.dailyLimit ?? 50,
      });
    } catch (err) {
      console.error('Error fetching global state:', err);
    }
  };

  useEffect(() => {
    fetchGlobalState();
    const interval = setInterval(fetchGlobalState, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleToggleQueue = async () => {
    try {
      setQueueLoading(true);
      if (queueStatus?.state === 'RUNNING') {
        await QueueAPI.pauseQueue();
      } else {
        await QueueAPI.startQueue();
      }
      await fetchGlobalState();
    } catch (err) {
      console.error('Failed to toggle queue:', err);
    } finally {
      setQueueLoading(false);
    }
  };

  const handleOpenTestModal = (job = null) => {
    setTestInitialJob(job);
    setTestModalVisible(true);
  };

  return (
    <div className={`app-shell ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      <Navbar
        activeWorkspace={activeWorkspace}
        activeJobsSubTab={activeJobsSubTab}
        onSelectWorkspace={(ws, sub) => navigateWorkspace(ws, sub || activeJobsSubTab)}
        queueStatus={queueStatus}
        onToggleQueue={handleToggleQueue}
        queueLoading={queueLoading}
        sidebarCollapsed={sidebarCollapsed}
        onToggleSidebar={toggleSidebar}
        mobileDrawerOpen={mobileDrawerOpen}
        onCloseMobileDrawer={() => setMobileDrawerOpen(false)}
      />

      <div className="app-main-column">
        <WorkspaceHeader
          activeWorkspace={activeWorkspace}
          activeJobsSubTab={activeJobsSubTab}
          queueStatus={queueStatus}
          themeMode={themeMode}
          onToggleTheme={onToggleTheme}
          onOpenTestModal={handleOpenTestModal}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={toggleSidebar}
          onOpenMobileDrawer={() => setMobileDrawerOpen(true)}
          onNavigateWorkspace={navigateWorkspace}
          onLogout={onLogout}
        />

        <Content className="main-content">
          {activeWorkspace === 'home' && (
            <HomeDashboard
              onNavigateWorkspace={navigateWorkspace}
              onTriggerTestModal={handleOpenTestModal}
            />
          )}

          {activeWorkspace === 'jobs' && (
            <JobsWorkspace
              activeSubTab={activeJobsSubTab}
              onChangeSubTab={handleChangeJobsSubTab}
              queueStatus={queueStatus}
              onTriggerTestModal={handleOpenTestModal}
            />
          )}

          {activeWorkspace === 'planner' && (
            <PlannerWorkspace onNavigateWorkspace={navigateWorkspace} />
          )}

          {activeWorkspace === 'documents' && <PdfEditor />}

          {activeWorkspace === 'freelance' && <FreelanceProjects />}

          {activeWorkspace === 'learning' && <LearningHub />}

          {activeWorkspace === 'poc-sensor' && <PocSensor />}

          {activeWorkspace === 'finance' && <FinanceHub />}

          {activeWorkspace === 'settings' && (
            <Settings onTriggerTestModal={handleOpenTestModal} />
          )}
        </Content>

        <footer className="app-footer">
          <span>
            <strong>JenyOS</strong> · Personal Career, Freelance &amp; Learning Workspace
          </span>
          <span>Local-first · Safe Outreach Engine</span>
        </footer>
      </div>

      <TestEmailModal
        visible={testModalVisible}
        initialJob={testInitialJob}
        onClose={() => setTestModalVisible(false)}
      />
    </div>
  );
}

export function App() {
  const [themeMode, setThemeMode] = useState(
    () => localStorage.getItem('jenyos-theme') || 'light'
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', themeMode);
    localStorage.setItem('jenyos-theme', themeMode);
  }, [themeMode]);

  const toggleTheme = () => {
    setThemeMode((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const isDark = themeMode === 'dark';

  // 'checking' | 'authed' | 'guest'
  const [authState, setAuthState] = useState(getToken() ? 'checking' : 'guest');

  useEffect(() => {
    if (getToken()) {
      AuthAPI.me()
        .then(() => setAuthState('authed'))
        .catch(() => {
          clearToken();
          setAuthState('guest');
        });
    }
    const onExpired = () => setAuthState('guest');
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
  }, []);

  const handleLogout = () => {
    clearToken();
    setAuthState('guest');
  };

  return (
    <ConfigProvider
      theme={{
        algorithm: isDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
        token: {
          colorPrimary: isDark ? '#465fff' : '#465fff',
          colorSuccess: isDark ? '#32d583' : '#12b76a',
          colorWarning: isDark ? '#fdb022' : '#f79009',
          colorError: isDark ? '#f97066' : '#f04438',
          colorInfo: isDark ? '#36bffa' : '#0ba5ec',
          borderRadius: 8,
          colorTextBase: isDark ? '#ffffff' : '#101828',
          colorTextSecondary: isDark ? '#98a2b3' : '#344054',
          colorBgContainer: isDark ? '#171f2f' : '#ffffff',
          colorBgElevated: isDark ? '#1d2939' : '#ffffff',
          colorBorder: isDark ? '#1d2939' : '#e4e7ec',
          colorBorderSecondary: isDark ? '#1d2939' : '#f2f4f7',
          fontFamily:
            "'Outfit', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        },
        components: {
          Button: {
            borderRadius: 8,
            fontWeight: 600,
            controlHeight: 38,
            paddingInline: 14,
          },
          Card: {
            borderRadiusLG: 16,
          },
          Table: {
            headerBg: isDark ? '#1d2939' : '#f9fafb',
            headerColor: isDark ? '#98a2b3' : '#667085',
            rowHoverBg: isDark ? '#1d2939' : '#f9fafb',
            borderRadiusLG: 16,
          },
          Tag: {
            borderRadiusSM: 6,
          },
          Input: {
            borderRadius: 8,
            controlHeight: 38,
          },
          Select: {
            borderRadius: 8,
            controlHeight: 38,
          },
          Modal: {
            borderRadiusLG: 16,
          },
        },
      }}
    >
      <AntdApp>
        {authState === 'authed' && (
          <MainApp themeMode={themeMode} onToggleTheme={toggleTheme} onLogout={handleLogout} />
        )}
        {authState === 'guest' && <Login onSuccess={() => setAuthState('authed')} />}
      </AntdApp>
    </ConfigProvider>
  );
}

export default App;
