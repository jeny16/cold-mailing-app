import React from 'react';
import { Button, Empty, Input, Select } from 'antd';
import {
  ProjectOutlined,
  ReadOutlined,
  DollarOutlined,
  PlusOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import {
  PageContainer,
  PageHeader,
  KpiGrid,
  KpiCard,
  FilterToolbar,
  SectionCard,
} from '../components/ui/PageLayout';

export function FreelanceWorkspace() {
  return (
    <PageContainer>
      <PageHeader
        eyebrow="FREELANCE WORKSPACE"
        title="Freelance Projects & Clients"
        badge="0 Active Projects"
        subtitle="Manage client engagements, project milestones, deliverables, and contract timelines."
        actions={
          <Button type="primary" icon={<PlusOutlined />} disabled>
            Add Project (Phase 2)
          </Button>
        }
      />

      <KpiGrid columns={3}>
        <KpiCard
          label="Active Projects"
          value="0"
          icon={<ProjectOutlined />}
          tone="brand"
          meta="No active client contracts yet"
        />
        <KpiCard
          label="Open Proposals"
          value="0"
          icon={<ProjectOutlined />}
          tone="info"
          meta="Awaiting client sign-off"
        />
        <KpiCard
          label="Completed Deliverables"
          value="0"
          icon={<ProjectOutlined />}
          tone="success"
          meta="Shipped milestones"
        />
      </KpiGrid>

      <FilterToolbar
        left={
          <>
            <Input
              placeholder="Search client, project, deliverable..."
              prefix={<SearchOutlined style={{ color: 'var(--text-subtle)' }} />}
              style={{ width: 280 }}
              disabled
            />
            <Select
              defaultValue="ALL"
              style={{ width: 170 }}
              disabled
              options={[{ value: 'ALL', label: 'All Statuses' }]}
            />
          </>
        }
      />

      <SectionCard>
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="No freelance projects recorded yet. Client and milestone tracking will connect here in Phase 2."
        />
      </SectionCard>
    </PageContainer>
  );
}

export function LearningWorkspace() {
  return (
    <PageContainer>
      <PageHeader
        eyebrow="LEARNING WORKSPACE"
        title="Learning & Skill Mastery"
        badge="0 Topics Tracked"
        subtitle="Track technical courses, study logs, proof-of-work repositories, and skill progression."
        actions={
          <Button type="primary" icon={<PlusOutlined />} disabled>
            Add Learning Topic (Phase 2)
          </Button>
        }
      />

      <KpiGrid columns={3}>
        <KpiCard
          label="In Progress Topics"
          value="0"
          icon={<ReadOutlined />}
          tone="brand"
          meta="Courses & technical books"
        />
        <KpiCard
          label="Study Logs"
          value="0"
          icon={<ReadOutlined />}
          tone="info"
          meta="Recorded learning sessions"
        />
        <KpiCard
          label="Proof of Work"
          value="0"
          icon={<ReadOutlined />}
          tone="success"
          meta="Linked repositories & certificates"
        />
      </KpiGrid>

      <FilterToolbar
        left={
          <>
            <Input
              placeholder="Search skill, course, technology..."
              prefix={<SearchOutlined style={{ color: 'var(--text-subtle)' }} />}
              style={{ width: 280 }}
              disabled
            />
            <Select
              defaultValue="ALL"
              style={{ width: 170 }}
              disabled
              options={[{ value: 'ALL', label: 'All Categories' }]}
            />
          </>
        }
      />

      <SectionCard>
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="No learning items recorded yet. Course tracking and study logs will connect here in Phase 2."
        />
      </SectionCard>
    </PageContainer>
  );
}

export function FinanceWorkspace() {
  return (
    <PageContainer>
      <PageHeader
        eyebrow="FINANCE WORKSPACE"
        title="Freelance Income & Invoices"
        badge="0 Invoices"
        subtitle="Track client invoices, received payments, pending receivables, and workspace expenses."
        actions={
          <Button type="primary" icon={<PlusOutlined />} disabled>
            Record Transaction (Phase 2)
          </Button>
        }
      />

      <KpiGrid columns={3}>
        <KpiCard
          label="Received Income"
          value="₹0"
          icon={<DollarOutlined />}
          tone="success"
          meta="Paid client invoices"
        />
        <KpiCard
          label="Pending Receivables"
          value="₹0"
          icon={<DollarOutlined />}
          tone="warning"
          meta="Awaiting client settlement"
        />
        <KpiCard
          label="Logged Expenses"
          value="₹0"
          icon={<DollarOutlined />}
          tone="default"
          meta="Tools & infrastructure"
        />
      </KpiGrid>

      <FilterToolbar
        left={
          <>
            <Input
              placeholder="Search invoice, client, reference..."
              prefix={<SearchOutlined style={{ color: 'var(--text-subtle)' }} />}
              style={{ width: 280 }}
              disabled
            />
            <Select
              defaultValue="ALL"
              style={{ width: 170 }}
              disabled
              options={[{ value: 'ALL', label: 'All Transactions' }]}
            />
          </>
        }
      />

      <SectionCard>
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="No income transactions or invoices recorded yet. Financial ledger will connect here in Phase 2."
        />
      </SectionCard>
    </PageContainer>
  );
}

