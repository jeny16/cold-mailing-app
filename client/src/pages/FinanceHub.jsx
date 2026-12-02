import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
  DatePicker,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Progress,
  Select,
  Tag,
  Tooltip,
  message,
} from 'antd';
import {
  PlusOutlined,
  SearchOutlined,
  EditOutlined,
  DeleteOutlined,
  DollarOutlined,
  CalendarOutlined,
  ProjectOutlined,
  WalletOutlined,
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
import { FinanceAPI } from '../services/api';

const { TextArea } = Input;

const inr = (n) => `₹${Math.round(n || 0).toLocaleString('en-IN')}`;

export function FinanceHub() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [year, setYear] = useState('ALL');
  const [modal, setModal] = useState({ open: false, editing: null });
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  const load = useCallback(async () => {
    try {
      setEntries((await FinanceAPI.list()).entries || []);
    } catch (err) {
      message.error(err.response?.data?.error || 'Failed to load income');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const years = useMemo(
    () => [...new Set(entries.filter((e) => e.receivedAt).map((e) => dayjs(e.receivedAt).year()))].sort((a, b) => b - a),
    [entries]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (year === 'UNDATED' && e.receivedAt) return false;
      if (year !== 'ALL' && year !== 'UNDATED' && (!e.receivedAt || dayjs(e.receivedAt).year() !== year)) return false;
      return !q || [e.project, e.client, e.notes].some((v) => (v || '').toLowerCase().includes(q));
    });
  }, [entries, search, year]);

  const stats = useMemo(() => {
    const now = dayjs();
    const sum = (list) => list.reduce((n, e) => n + e.amount, 0);
    const dated = entries.filter((e) => e.receivedAt);
    const thisMonth = dated.filter((e) => dayjs(e.receivedAt).isSame(now, 'month'));
    const lastMonth = dated.filter((e) => dayjs(e.receivedAt).isSame(now.subtract(1, 'month'), 'month'));
    const thisYear = dated.filter((e) => dayjs(e.receivedAt).isSame(now, 'year'));
    return {
      total: sum(entries),
      month: sum(thisMonth),
      monthDelta: sum(thisMonth) - sum(lastMonth),
      year: sum(thisYear),
      undated: entries.filter((e) => !e.receivedAt).length,
    };
  }, [entries]);

  // Totals by client (falls back to the project name) – the main "where did income come from" view
  const byProject = useMemo(() => {
    const m = new Map();
    filtered.forEach((e) => {
      const key = e.client || e.project;
      const row = m.get(key) || { key, total: 0, count: 0, last: null };
      row.total += e.amount;
      row.count += 1;
      if (e.receivedAt && (!row.last || dayjs(e.receivedAt).isAfter(row.last))) row.last = e.receivedAt;
      m.set(key, row);
    });
    return [...m.values()].sort((a, b) => b.total - a.total);
  }, [filtered]);

  const filteredTotal = filtered.reduce((n, e) => n + e.amount, 0);

  const monthly = useMemo(() => {
    const m = new Map();
    filtered.filter((e) => e.receivedAt).forEach((e) => {
      const k = dayjs(e.receivedAt).format('YYYY-MM');
      m.set(k, (m.get(k) || 0) + e.amount);
    });
    return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 12);
  }, [filtered]);
  const maxMonth = Math.max(1, ...monthly.map(([, v]) => v));

  const openModal = (entry = null) => {
    form.resetFields();
    form.setFieldsValue(
      entry
        ? { ...entry, receivedAt: entry.receivedAt ? dayjs(entry.receivedAt) : null }
        : { receivedAt: dayjs() }
    );
    setModal({ open: true, editing: entry });
  };

  const submit = async (values) => {
    const payload = {
      ...values,
      receivedAt: values.receivedAt ? values.receivedAt.format('YYYY-MM-DD') : null,
    };
    try {
      setSaving(true);
      if (modal.editing) await FinanceAPI.update(modal.editing._id, payload);
      else await FinanceAPI.create(payload);
      message.success(modal.editing ? 'Entry updated' : 'Payment added');
      setModal({ open: false, editing: null });
      load();
    } catch (err) {
      message.error(err.response?.data?.error || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (e) => {
    try {
      await FinanceAPI.remove(e._id);
      setEntries((prev) => prev.filter((x) => x._id !== e._id));
      message.success('Entry deleted');
    } catch (err) {
      message.error(err.response?.data?.error || 'Failed to delete');
    }
  };

  const columns = [
    {
      title: 'Date',
      key: 'date',
      width: 140,
      render: (_, e) =>
        e.receivedAt ? (
          dayjs(e.receivedAt).format('DD MMM YYYY')
        ) : (
          <Tooltip title={e.dateNote || 'No date recorded'}>
            <Tag style={{ margin: 0 }}>{e.dateNote ? e.dateNote.split('(')[0].trim() : 'Undated'}</Tag>
          </Tooltip>
        ),
    },
    {
      title: 'Project',
      key: 'project',
      render: (_, e) => (
        <div>
          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{e.project}</div>
          {e.client && <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{e.client}</div>}
        </div>
      ),
    },
    {
      title: 'Amount',
      dataIndex: 'amount',
      key: 'amount',
      align: 'right',
      render: (a) => <strong>{inr(a)}</strong>,
    },
    { title: 'Notes', dataIndex: 'notes', key: 'notes', ellipsis: true, render: (n) => n || '—' },
    {
      title: 'Actions',
      key: 'actions',
      align: 'right',
      width: 100,
      render: (_, e) => (
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <Tooltip title="Edit">
            <Button size="small" type="text" icon={<EditOutlined />} onClick={() => openModal(e)} />
          </Tooltip>
          <Popconfirm title="Delete this payment?" okText="Delete" okButtonProps={{ danger: true }} onConfirm={() => remove(e)}>
            <Button size="small" type="text" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </div>
      ),
    },
  ];

  const delta = stats.monthDelta;

  return (
    <PageContainer>
      <PageHeader
        eyebrow="FINANCE WORKSPACE"
        title="Freelance Income"
        badge={`${entries.length} payments`}
        subtitle="Every payment you've received for freelance work, by project and month."
        actions={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => openModal()}>
            Add Payment
          </Button>
        }
      />

      <KpiGrid columns={4}>
        <KpiCard label="Total Received" value={inr(stats.total)} icon={<WalletOutlined />} tone="brand" meta={`${entries.length} payments`} />
        <KpiCard
          label="This Month"
          value={inr(stats.month)}
          icon={<CalendarOutlined />}
          tone="success"
          meta={delta === 0 ? 'Same as last month' : `${delta > 0 ? '+' : '−'}${inr(Math.abs(delta))} vs last`}
        />
        <KpiCard label={`This Year (${dayjs().year()})`} value={inr(stats.year)} icon={<DollarOutlined />} tone="info" meta="Dated payments only" />
        <KpiCard label="Projects / Clients" value={byProject.length} icon={<ProjectOutlined />} tone="warning" meta={stats.undated ? `${stats.undated} undated` : 'All dated'} />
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
              value={year}
              onChange={setYear}
              style={{ width: 160 }}
              options={[
                { value: 'ALL', label: 'All time' },
                ...years.map((y) => ({ value: y, label: String(y) })),
                { value: 'UNDATED', label: 'Undated' },
              ]}
            />
          </>
        }
        right={<span style={{ color: 'var(--text-muted)' }}>Showing total <strong style={{ color: 'var(--text-primary)' }}>{inr(filteredTotal)}</strong></span>}
      />

      <SectionCard title="Payments" subtitle="Newest first. Undated rows are listed at the end." badge={filtered.length} noPadding>
        <CustomTable
          dataSource={filtered}
          columns={columns}
          rowKey="_id"
          loading={loading}
          pagination={{ pageSize: 12, hideOnSinglePage: true }}
          locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No payments yet. Add your first one." /> }}
        />
      </SectionCard>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 20 }}>
        <SectionCard title="By Client / Project" subtitle="Where your income came from">
          {byProject.length === 0 ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {byProject.map((p) => (
                <div key={p.key}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                    <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{p.key}</span>
                    <strong>{inr(p.total)}</strong>
                  </div>
                  <Progress percent={Math.round((p.total / (filteredTotal || 1)) * 100)} size="small" showInfo={false} />
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {p.count} payment{p.count > 1 ? 's' : ''}
                    {p.last ? ` · last ${dayjs(p.last).format('DD MMM YYYY')}` : ''}
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard title="Monthly Income" subtitle="Dated payments, last 12 months with income">
          {monthly.length === 0 ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {monthly.map(([k, v]) => (
                <div key={k}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>{dayjs(`${k}-01`).format('MMM YYYY')}</span>
                    <strong>{inr(v)}</strong>
                  </div>
                  <Progress percent={Math.round((v / maxMonth) * 100)} size="small" showInfo={false} strokeColor="#12b76a" />
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>

      <Modal
        open={modal.open}
        title={modal.editing ? 'Edit Payment' : 'Add Payment'}
        onCancel={() => setModal({ open: false, editing: null })}
        okText={modal.editing ? 'Save changes' : 'Add payment'}
        onOk={() => form.submit()}
        confirmLoading={saving}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={submit} requiredMark="optional">
          <Form.Item name="project" label="Project" rules={[{ required: true, message: 'Required' }]}>
            <Input placeholder="e.g. BarberVerse Backend" />
          </Form.Item>
          <Form.Item name="client" label="Client" extra="Used to group projects together (e.g. Empire).">
            <Input />
          </Form.Item>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <Form.Item name="amount" label="Amount (₹)" rules={[{ required: true, message: 'Required' }]}>
              <InputNumber min={0} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="receivedAt" label="Date received">
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
          </div>
          <Form.Item name="notes" label="Notes">
            <TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>
    </PageContainer>
  );
}

export default FinanceHub;

