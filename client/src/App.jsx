import React, { useState, useEffect } from 'react';
import { ConfigProvider, Layout, App as AntdApp } from 'antd';
import { Navbar } from './components/Navbar';
import { Dashboard } from './pages/Dashboard';
import { JobReview } from './pages/JobReview';
import { EmailQueue } from './pages/EmailQueue';
import { SentHistory } from './pages/SentHistory';
import { ImportJobs } from './pages/ImportJobs';
import { Settings } from './pages/Settings';
import { TestEmailModal } from './components/TestEmailModal';
import { QueueAPI, StatsAPI } from './services/api';

const { Content } = Layout;

function MainApp() {
  const routeToTab = (pathname) => {
    const tab = pathname.replace(/^\/+|\/+$/g, '').split('/')[0];
    return ['dashboard', 'review', 'queue', 'history', 'import', 'settings'].includes(tab) ? tab : 'dashboard';
  };
  const [activeTab, setActiveTab] = useState(() => routeToTab(window.location.pathname));
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => localStorage.getItem('outreach-sidebar-collapsed') === 'true');
  const [queueStatus, setQueueStatus] = useState(null);
  const [queueLoading, setQueueLoading] = useState(false);

  // Global test email modal
  const [testModalVisible, setTestModalVisible] = useState(false);
  const [testInitialJob, setTestInitialJob] = useState(null);

  useEffect(() => {
    const handlePopState = () => setActiveTab(routeToTab(window.location.pathname));
    window.addEventListener('popstate', handlePopState);
    if (window.location.pathname === '/') {
      window.history.replaceState({ tab: 'dashboard' }, '', '/dashboard');
    }
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateToTab = (tab) => {
    setActiveTab(tab);
    const path = `/${tab}`;
    if (window.location.pathname !== path) window.history.pushState({ tab }, '', path);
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
      setQueueStatus({
        ...queueRes,
        reviewCount: statsRes.stats?.review || 0,
      });
    } catch (err) {
      console.error('Error fetching global state:', err);
    }
  };

  useEffect(() => {
    fetchGlobalState();
    const interval = setInterval(fetchGlobalState, 4000);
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
        activeTab={activeTab}
        onSelectTab={navigateToTab}
        queueStatus={queueStatus}
        onToggleQueue={handleToggleQueue}
        queueLoading={queueLoading}
        sidebarCollapsed={sidebarCollapsed}
        onToggleSidebar={toggleSidebar}
      />

      <div className="app-main-column">
      <Content className="main-content">
        {activeTab === 'dashboard' && (
          <Dashboard
            onNavigate={navigateToTab}
            onTriggerTestModal={handleOpenTestModal}
          />
        )}

        {activeTab === 'review' && (
          <JobReview onSendTestTrigger={handleOpenTestModal} />
        )}

        {activeTab === 'queue' && <EmailQueue />}

        {activeTab === 'history' && <SentHistory />}

        {activeTab === 'import' && (
          <ImportJobs onNavigateToReview={() => navigateToTab('review')} />
        )}

        {activeTab === 'settings' && (
          <Settings onTriggerTestModal={handleOpenTestModal} />
        )}
      </Content>

      <footer className="app-footer">Outreach Desk <span>·</span> Your job search, in one place</footer>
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
  return (
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: '#0f766e',
          colorSuccess: '#16846b',
          colorWarning: '#d49a3a',
          colorError: '#ef4444',
          colorInfo: '#318b83',
          borderRadius: 10,
          colorTextBase: '#182b2a',
          colorTextSecondary: '#6d7c77',
          colorBgContainer: '#fffefa',
          colorBorder: '#e5e8df',
          colorBorderSecondary: '#eff0e9',
          fontFamily: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        },
        components: {
          Button: {
            borderRadius: 8,
            fontWeight: 600,
            controlHeight: 36,
          },
          Card: {
            borderRadiusLG: 14,
          },
          Table: {
            headerBg: '#f4f4ec',
            headerColor: '#53635f',
            rowHoverBg: '#f7faf7',
            borderRadiusLG: 14,
          },
          Tag: {
            borderRadiusSM: 6,
          },
          Input: {
            borderRadius: 8,
            controlHeight: 36,
          },
          Select: {
            borderRadius: 8,
            controlHeight: 36,
          },
        },
      }}
    >
      <AntdApp>
        <MainApp />
      </AntdApp>
    </ConfigProvider>
  );
}

export default App;
