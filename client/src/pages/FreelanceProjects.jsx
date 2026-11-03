import React, { useEffect, useMemo, useState, useCallback } from 'react';
import {
  Button,
  Drawer,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  DatePicker,
  Tag,
  Tooltip,
  message,
} from 'antd';
import {
  PlusOutlined,
  SearchOutlined,
  ProjectOutlined,
  KeyOutlined,
  EditOutlined,
  DeleteOutlined,
  EyeOutlined,
  EyeInvisibleOutlined,
  CopyOutlined,
  LockOutlined,
  LinkOutlined,
  DollarOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import {
  PageContainer,
  PageHeader,
  KpiGrid,
  KpiCard,
  FilterToolbar,
  SectionCard,
} from '../components/ui/PageLayout';
import { CustomTable } from '../components/CustomTable';
import { FreelanceAPI } from '../services/api';

const { TextArea } = Input;

const STATUS_META = {
  PROPOSAL: { label: 'Proposal', color: 'blue' },
  ACTIVE: { label: 'Active', color: 'green' },
  ON_HOLD: { label: 'On hold', color: 'orange' },
  COMPLETED: { label: 'Completed', color: 'default' },
  CANCELLED: { label: 'Cancelled', color: 'red' },
};
const STATUS_OPTIONS = Object.entries(STATUS_META).map(([value, m]) => ({ value, label: m.label }));

const CATEGORY_OPTIONS = [
  { value: 'LOGIN', label: 'Login / Account' },
  { value: 'HOSTING', label: 'Hosting / Server' },
  { value: 'DATABASE', label: 'Database' },
  { value: 'API_KEY', label: 'API key / Token' },
  { value: 'REPO', label: 'Repository' },
  { value: 'DOMAIN', label: 'Domain / DNS' },
  { value: 'OTHER', label: 'Other' },
];

const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED'].map((c) => ({ value: c, label: c }));

const money = (amount, currency = 'INR') => {
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount || 0);
  } catch {
    return `${currency} ${amount || 0}`;
  }
};

export function FreelanceProjects() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [projectModal, setProjectModal] = useState({ open: false, editing: null });
  const [saving, setSaving] = useState(false);
  const [projectForm] = Form.useForm();

  const [vaultProjectId, setVaultProjectId] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await FreelanceAPI.list();
      setProjects(res.projects || []);
    } catch (err) {
      message.error(err.response?.data?.error || 'Failed to load projects');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const replaceProject = (project) =>
    setProjects((prev) => prev.map((p) => (p._id === project._id ? project : p)));

  const vaultProject = projects.find((p) => p._id === vaultProjectId) || null;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
      if (!q) return true;
      return [p.name, p.client, p.clientEmail].some((v) => (v || '').toLowerCase().includes(q));
    });
  }, [projects, search, statusFilter]);

  const kpis = useMemo(() => {
    const active = projects.filter((p) => p.status === 'ACTIVE');
    const byCurrency = {};
    active.forEach((p) => {
      byCurrency[p.currency || 'INR'] = (byCurrency[p.currency || 'INR'] || 0) + (p.budget || 0);
    });
    const budgetText = Object.keys(byCurrency).length
      ? Object.entries(byCurrency).map(([c, v]) => money(v, c)).join(' · ')
      : money(0);
    return {
      active: active.length,
      proposals: projects.filter((p) => p.status === 'PROPOSAL').length,
      completed: projects.filter((p) => p.status === 'COMPLETED').length,
      credentials: projects.reduce((n, p) => n + (p.credentials?.length || 0), 0),
      budgetText,
    };
  }, [projects]);

  // ---------- Project modal ----------
  const openProjectModal = (project = null) => {
    projectForm.resetFields();
    projectForm.setFieldsValue(
      project
        ? {
            ...project,
            startDate: project.startDate ? dayjs(project.startDate) : null,
            dueDate: project.dueDate ? dayjs(project.dueDate) : null,
          }
        : { status: 'ACTIVE', currency: 'INR', budget: 0 }
    );
    setProjectModal({ open: true, editing: project });
  };

  const submitProject = async (values) => {
    const payload = {
      ...values,
      startDate: values.startDate ? values.startDate.toISOString() : null,
      dueDate: values.dueDate ? values.dueDate.toISOString() : null,
    };
    try {
      setSaving(true);
      if (projectModal.editing) {
        const res = await FreelanceAPI.update(projectModal.editing._id, payload);
        replaceProject(res.project);
        message.success('Project updated');
      } else {
        const res = await FreelanceAPI.create(payload);
        setProjects((prev) => [res.project, ...prev]);
        message.success('Project added');
      }
      setProjectModal({ open: false, editing: null });
    } catch (err) {
      message.error(err.response?.data?.error || 'Failed to save project');
    } finally {
      setSaving(false);
    }
  };

  const deleteProject = async (project) => {
    try {
      await FreelanceAPI.remove(project._id);
      setProjects((prev) => prev.filter((p) => p._id !== project._id));
      message.success('Project deleted');
    } catch (err) {
      message.error(err.response?.data?.error || 'Failed to delete project');
    }
  };

  const columns = [
    {
      title: 'Project',
      dataIndex: 'name',
      key: 'name',
      render: (name, p) => (
        <div>
          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{name}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{p.client || 'No client set'}</div>
        </div>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (s) => (
        <Tag color={STATUS_META[s]?.color} style={{ margin: 0, fontWeight: 600 }}>
          {STATUS_META[s]?.label || s}
        </Tag>
      ),
    },
    {
      title: 'Budget',
      key: 'budget',
      render: (_, p) => (p.budget ? money(p.budget, p.currency) : '—'),
    },
    {
      title: 'Due',
      dataIndex: 'dueDate',
      key: 'dueDate',
      render: (d) => (d ? dayjs(d).format('DD MMM YYYY') : '—'),
    },
    {
      title: 'Vault',
      key: 'vault',
      render: (_, p) => (
        <Button size="small" icon={<KeyOutlined />} onClick={() => setVaultProjectId(p._id)}>
          {p.credentials?.length || 0} credential{(p.credentials?.length || 0) === 1 ? '' : 's'}
        </Button>
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      align: 'right',
      width: 120,
      render: (_, p) => (
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          {p.liveUrl && (
            <Tooltip title="Open live site">
              <Button size="small" type="text" icon={<LinkOutlined />} href={p.liveUrl} target="_blank" rel="noreferrer" />
            </Tooltip>
          )}
          <Tooltip title="Edit">
            <Button size="small" type="text" icon={<EditOutlined />} onClick={() => openProjectModal(p)} />
          </Tooltip>
          <Popconfirm
            title="Delete this project?"
            description="All stored credentials for it will be permanently removed."
            okText="Delete"
            okButtonProps={{ danger: true }}
            onConfirm={() => deleteProject(p)}
          >
            <Button size="small" type="text" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </div>
      ),
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        eyebrow="FREELANCE WORKSPACE"
        title="Freelance Projects & Vault"
        badge={`${kpis.active} Active`}
        subtitle="Track client projects and keep their credentials in an encrypted, private vault."
        actions={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => openProjectModal()}>
            Add Project
          </Button>
        }
      />

      <KpiGrid columns={4}>
        <KpiCard label="Active Projects" value={kpis.active} icon={<ProjectOutlined />} tone="brand" meta={`${kpis.proposals} proposals`} />
        <KpiCard label="Active Budget" value={kpis.budgetText} icon={<DollarOutlined />} tone="success" meta="Sum of active" />
        <KpiCard label="Completed" value={kpis.completed} icon={<ProjectOutlined />} tone="info" meta="Delivered" />
        <KpiCard label="Stored Credentials" value={kpis.credentials} icon={<LockOutlined />} tone="warning" meta="AES-256 encrypted" />
      </KpiGrid>

      <FilterToolbar
        left={
          <>
            <Input
              allowClear
              placeholder="Search project or client..."
              prefix={<SearchOutlined style={{ color: 'var(--text-subtle)' }} />}
              style={{ width: 280 }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Select
              value={statusFilter}
              onChange={setStatusFilter}
              style={{ width: 170 }}
              options={[{ value: 'ALL', label: 'All Statuses' }, ...STATUS_OPTIONS]}
            />
          </>
        }
      />

      <SectionCard noPadding>
        <CustomTable
          dataSource={filtered}
          columns={columns}
          rowKey="_id"
          loading={loading}
          pagination={{ pageSize: 10, hideOnSinglePage: true }}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={projects.length ? 'No projects match your filters.' : 'No projects yet. Add your first freelance project.'}
              />
            ),
          }}
        />
      </SectionCard>

      {/* Add / edit project */}
      <Modal
        open={projectModal.open}
        title={projectModal.editing ? 'Edit Project' : 'Add Project'}
        onCancel={() => setProjectModal({ open: false, editing: null })}
        okText={projectModal.editing ? 'Save changes' : 'Add project'}
        onOk={() => projectForm.submit()}
        confirmLoading={saving}
        width={640}
        destroyOnClose
      >
        <Form form={projectForm} layout="vertical" onFinish={submitProject} requiredMark="optional">
          <Form.Item name="name" label="Project name" rules={[{ required: true, message: 'Required' }]}>
            <Input placeholder="e.g. Acme storefront rebuild" />
          </Form.Item>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <Form.Item name="client" label="Client">
              <Input />
            </Form.Item>
            <Form.Item name="clientEmail" label="Client email" rules={[{ type: 'email' }]}>
              <Input />
            </Form.Item>
            <Form.Item name="status" label="Status">
              <Select options={STATUS_OPTIONS} />
            </Form.Item>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px', gap: 8 }}>
              <Form.Item name="budget" label="Budget">
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
              <Form.Item name="currency" label="Currency">
                <Select options={CURRENCIES} />
              </Form.Item>
            </div>
            <Form.Item name="startDate" label="Start date">
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="dueDate" label="Due date">
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="repoUrl" label="Repository URL">
              <Input placeholder="https://github.com/..." />
            </Form.Item>
            <Form.Item name="liveUrl" label="Live URL">
              <Input placeholder="https://..." />
            </Form.Item>
          </div>
          <Form.Item name="notes" label="Notes">
            <TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>

      <VaultDrawer
        project={vaultProject}
        onClose={() => setVaultProjectId(null)}
        onChange={replaceProject}
      />
    </PageContainer>
  );
}

/** Credentials vault for a single project. Secrets are fetched on demand and never kept in the list payload. */
function VaultDrawer({ project, onClose, onChange }) {
  const [form] = Form.useForm();
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [revealed, setRevealed] = useState({}); // credId -> secret (cleared on close)

  useEffect(() => {
    if (!project) {
      setRevealed({});
      setEditingId(null);
      form.resetFields();
    }
  }, [project, form]);

  const startEdit = (cred) => {
    setEditingId(cred._id);
    form.setFieldsValue({ ...cred, secret: '' });
  };

  const resetForm = () => {
    setEditingId(null);
    form.resetFields();
  };

  const submit = async (values) => {
    try {
      setSaving(true);
      const res = editingId
        ? await FreelanceAPI.updateCredential(project._id, editingId, values)
        : await FreelanceAPI.addCredential(project._id, values);
      onChange(res.project);
      if (editingId) setRevealed((r) => ({ ...r, [editingId]: undefined }));
      resetForm();
      message.success(editingId ? 'Credential updated' : 'Credential saved (encrypted)');
    } catch (err) {
      message.error(err.response?.data?.error || 'Failed to save credential');
    } finally {
      setSaving(false);
    }
  };

  const toggleReveal = async (cred) => {
    if (revealed[cred._id] !== undefined) {
      setRevealed((r) => ({ ...r, [cred._id]: undefined }));
      return;
    }
    try {
      const res = await FreelanceAPI.revealCredential(project._id, cred._id);
      setRevealed((r) => ({ ...r, [cred._id]: res.secret }));
    } catch (err) {
      message.error(err.response?.data?.error || 'Failed to decrypt');
    }
  };

  const copy = async (text, what) => {
    try {
      await navigator.clipboard.writeText(text);
      message.success(`${what} copied`);
    } catch {
      message.error('Clipboard unavailable');
    }
  };

  const copySecret = async (cred) => {
    try {
      const secret = revealed[cred._id] ?? (await FreelanceAPI.revealCredential(project._id, cred._id)).secret;
      await copy(secret, 'Secret');
    } catch (err) {
      message.error(err.response?.data?.error || 'Failed to decrypt');
    }
  };

  const remove = async (cred) => {
    try {
      const res = await FreelanceAPI.removeCredential(project._id, cred._id);
      onChange(res.project);
      if (editingId === cred._id) resetForm();
      message.success('Credential deleted');
    } catch (err) {
      message.error(err.response?.data?.error || 'Failed to delete');
    }
  };

  const creds = project?.credentials || [];

  return (
    <Drawer
      open={!!project}
      onClose={onClose}
      width={520}
      destroyOnClose
      title={project ? `Credentials · ${project.name}` : ''}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {creds.length === 0 && (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No credentials stored for this project." />
        )}

        {creds.map((c) => (
          <div
            key={c._id}
            style={{
              border: '1px solid var(--border)',
              borderRadius: 12,
              padding: 16,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              background: editingId === c._id ? 'var(--surface-subtle)' : 'var(--surface)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <strong style={{ color: 'var(--text-primary)' }}>{c.label}</strong>
              <Tag style={{ margin: 0 }}>{CATEGORY_OPTIONS.find((o) => o.value === c.category)?.label || c.category}</Tag>
            </div>

            {c.url && (
              <a href={c.url} target="_blank" rel="noreferrer" style={{ fontSize: 13, wordBreak: 'break-all' }}>
                {c.url}
              </a>
            )}

            {c.username && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                <span style={{ color: 'var(--text-muted)', minWidth: 72 }}>Username</span>
                <code style={{ flex: 1, wordBreak: 'break-all' }}>{c.username}</code>
                <Button size="small" type="text" icon={<CopyOutlined />} onClick={() => copy(c.username, 'Username')} />
              </div>
            )}

            {c.hasSecret && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                <span style={{ color: 'var(--text-muted)', minWidth: 72 }}>Secret</span>
                <code style={{ flex: 1, wordBreak: 'break-all' }}>
                  {revealed[c._id] !== undefined ? revealed[c._id] : '••••••••••••'}
                </code>
                <Tooltip title={revealed[c._id] !== undefined ? 'Hide' : 'Reveal'}>
                  <Button
                    size="small"
                    type="text"
                    icon={revealed[c._id] !== undefined ? <EyeInvisibleOutlined /> : <EyeOutlined />}
                    onClick={() => toggleReveal(c)}
                  />
                </Tooltip>
                <Button size="small" type="text" icon={<CopyOutlined />} onClick={() => copySecret(c)} />
              </div>
            )}

            {c.notes && <div style={{ fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'pre-wrap' }}>{c.notes}</div>}

            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <Button size="small" icon={<EditOutlined />} onClick={() => startEdit(c)}>
                Edit
              </Button>
              <Popconfirm title="Delete this credential?" okText="Delete" okButtonProps={{ danger: true }} onConfirm={() => remove(c)}>
                <Button size="small" danger icon={<DeleteOutlined />}>
                  Delete
                </Button>
              </Popconfirm>
            </div>
          </div>
        ))}

        <div style={{ borderTop: '1px solid var(--border)', paddingTop: 16 }}>
          <div style={{ fontWeight: 600, marginBottom: 12, color: 'var(--text-primary)' }}>
            {editingId ? 'Edit credential' : 'Add credential'}
          </div>
          <Form form={form} layout="vertical" onFinish={submit} requiredMark="optional" initialValues={{ category: 'LOGIN' }}>
            <Form.Item name="label" label="Label" rules={[{ required: true, message: 'Required' }]}>
              <Input placeholder="e.g. cPanel, Vercel, Stripe live key" />
            </Form.Item>
            <Form.Item name="category" label="Type">
              <Select options={CATEGORY_OPTIONS} />
            </Form.Item>
            <Form.Item name="url" label="URL">
              <Input placeholder="https://..." />
            </Form.Item>
            <Form.Item name="username" label="Username / Email">
              <Input autoComplete="off" />
            </Form.Item>
            <Form.Item
              name="secret"
              label="Password / Secret"
              extra={editingId ? 'Leave blank to keep the current secret.' : 'Encrypted before it is stored.'}
            >
              <Input.Password autoComplete="new-password" />
            </Form.Item>
            <Form.Item name="notes" label="Notes">
              <TextArea rows={2} />
            </Form.Item>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              {editingId && <Button onClick={resetForm}>Cancel</Button>}
              <Button type="primary" htmlType="submit" loading={saving} icon={<LockOutlined />}>
                {editingId ? 'Save changes' : 'Save credential'}
              </Button>
            </div>
          </Form>
        </div>
      </div>
    </Drawer>
  );
}

export default FreelanceProjects;

